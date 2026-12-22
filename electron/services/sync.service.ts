import { safeStorage } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type { NoteRecord, SyncStatus } from '../../src/types/memospace';
import {
  decodeNoteFromSync,
  deriveAuthToken,
  encodeNoteForSync,
  mergeNotes,
  normalizeSyncUrl,
  type SyncApiResponse,
} from '../../src/utils/syncProtocol';
import { getDatabase, getDbPath } from '../database/connection';
import { NotesRepository } from '../database/notes.repository';
import { SettingsRepository } from '../database/settings.repository';

const SYNC_INTERVAL_MS = 30_000;
const DEBOUNCE_SYNC_MS = 2_500;

export class SyncService {
  private intervalTimer: NodeJS.Timeout | null = null;
  private debounceTimer: NodeJS.Timeout | null = null;
  private inFlight = false;
  private lastSyncedAt: string | null = null;
  private lastError: string | null = null;
  private lastMergedCount = 0;
  private state: SyncStatus['state'] = 'disabled';

  constructor(private readonly onStatusChanged?: (status: SyncStatus) => void) {}

  private getSecretPath(): string {
    return path.join(path.dirname(getDbPath()), '.sync-key');
  }

  private savePassphrase(passphrase: string): void {
    const filePath = this.getSecretPath();
    fs.mkdirSync(path.dirname(filePath), { recursive: true, mode: 0o700 });
    if (safeStorage.isEncryptionAvailable()) {
      const encrypted = safeStorage.encryptString(passphrase);
      fs.writeFileSync(filePath, encrypted, { mode: 0o600 });
    } else {
      fs.writeFileSync(filePath, Buffer.from(`plain:${passphrase}`, 'utf8'), { mode: 0o600 });
    }
  }

  private loadPassphrase(): string | null {
    const filePath = this.getSecretPath();
    if (!fs.existsSync(filePath)) return null;
    try {
      const raw = fs.readFileSync(filePath);
      const asText = raw.toString('utf8');
      if (asText.startsWith('plain:')) {
        return asText.slice(6);
      }
      if (safeStorage.isEncryptionAvailable()) {
        return safeStorage.decryptString(raw);
      }
      return null;
    } catch {
      return null;
    }
  }

  private clearPassphrase(): void {
    const filePath = this.getSecretPath();
    if (fs.existsSync(filePath)) {
      fs.rmSync(filePath, { force: true });
    }
  }

  getStatus(): SyncStatus {
    const settings = new SettingsRepository(getDatabase()).getAll();
    const hasPassphrase = Boolean(this.loadPassphrase());
    const state: SyncStatus['state'] = settings.syncEnabled ? this.state : 'disabled';
    return {
      enabled: settings.syncEnabled,
      url: settings.syncUrl,
      encrypt: settings.syncEncrypt,
      hasPassphrase,
      state,
      lastSyncedAt: this.lastSyncedAt,
      lastError: this.lastError,
      lastMergedCount: this.lastMergedCount,
    };
  }

  private emitStatus(): void {
    this.onStatusChanged?.(this.getStatus());
  }

  configure(input: {
    enabled: boolean;
    url: string;
    encrypt: boolean;
    passphrase?: string;
  }): SyncStatus {
    const normalizedUrl = input.url.trim() ? normalizeSyncUrl(input.url) : '';
    const settingsRepo = new SettingsRepository(getDatabase());

    if (input.passphrase && input.passphrase.trim().length > 0) {
      this.savePassphrase(input.passphrase.trim());
    } else if (!input.enabled && input.passphrase === '') {
      this.clearPassphrase();
    }

    settingsRepo.update({
      syncEnabled: input.enabled,
      syncUrl: normalizedUrl,
      syncEncrypt: input.encrypt,
    });

    this.lastError = null;
    if (input.enabled && normalizedUrl) {
      this.state = 'idle';
      this.startBackgroundLoop();
      void this.syncNow();
    } else {
      this.state = 'disabled';
      this.stop();
    }
    this.emitStatus();
    return this.getStatus();
  }

  async testConnection(
    rawUrl: string,
    passphraseOverride?: string
  ): Promise<{ ok: boolean; configured: boolean }> {
    const origin = normalizeSyncUrl(rawUrl);
    const healthRes = await fetch(`${origin}/api/health`, {
      method: 'GET',
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(10_000),
    });
    if (!healthRes.ok) {
      throw new Error(`Sync endpoint returned HTTP ${healthRes.status}.`);
    }
    const health = (await healthRes.json()) as { ok?: boolean; configured?: boolean };
    if (!health.ok) {
      throw new Error('Unexpected response from /api/health.');
    }

    const pass = passphraseOverride?.trim() || this.loadPassphrase();
    if (pass && health.configured) {
      const auth = await deriveAuthToken(pass);
      const authRes = await fetch(`${origin}/api/sync`, {
        method: 'GET',
        headers: {
          accept: 'application/json',
          'x-memospace-auth': auth,
        },
        signal: AbortSignal.timeout(10_000),
      });
      if (authRes.status === 401) {
        throw new Error('Passphrase does not match MEMOSPACE_SYNC_SECRET on Netlify.');
      }
      if (!authRes.ok) {
        throw new Error(`Auth check returned HTTP ${authRes.status}.`);
      }
    }

    return { ok: true, configured: Boolean(health.configured) };
  }

  scheduleSyncSoon(): void {
    const settings = new SettingsRepository(getDatabase()).getAll();
    if (!settings.syncEnabled || !settings.syncUrl) return;
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null;
      void this.syncNow();
    }, DEBOUNCE_SYNC_MS);
  }

  async syncNow(): Promise<SyncStatus> {
    const settings = new SettingsRepository(getDatabase()).getAll();
    if (!settings.syncEnabled || !settings.syncUrl) {
      this.state = 'disabled';
      return this.getStatus();
    }
    if (this.inFlight) {
      return this.getStatus();
    }

    const passphrase = this.loadPassphrase();
    if (!passphrase) {
      this.state = 'error';
      this.lastError = 'Sync passphrase is missing. Re-enter it in Settings → Sync.';
      this.emitStatus();
      return this.getStatus();
    }

    this.inFlight = true;
    this.state = 'syncing';
    this.lastError = null;
    this.emitStatus();

    try {
      const origin = normalizeSyncUrl(settings.syncUrl);
      const authToken = await deriveAuthToken(passphrase);
      const repo = new NotesRepository(getDatabase());
      const localNotes = repo.getAll();

      // 1. Pull remote snapshot
      const getRes = await fetch(`${origin}/api/sync`, {
        method: 'GET',
        headers: {
          accept: 'application/json',
          'x-memospace-auth': authToken,
        },
        signal: AbortSignal.timeout(15_000),
      });

      const getBody = (await getRes.json().catch(() => ({}))) as SyncApiResponse;
      if (!getRes.ok || !getBody.ok) {
        throw new Error(getBody.error || `Sync GET failed (HTTP ${getRes.status}).`);
      }

      const remoteEnvelopes = Array.isArray(getBody.notes) ? getBody.notes : [];
      const remoteNotes: NoteRecord[] = [];
      for (const env of remoteEnvelopes) {
        remoteNotes.push(await decodeNoteFromSync(env, passphrase));
      }

      // 2. Merge deterministically (LWW) preserving desktop coordinates on mobile edits
      const { merged, toUpsertLocal } = mergeNotes(localNotes, remoteNotes);
      if (toUpsertLocal.length > 0) {
        repo.upsertSyncedMany(toUpsertLocal);
      }

      // 3. Push merged state back so mobile & other devices stay in sync
      const envelopes = await Promise.all(
        merged.map((note) => encodeNoteForSync(note, passphrase, settings.syncEncrypt))
      );

      const postRes = await fetch(`${origin}/api/sync`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
          'x-memospace-auth': authToken,
        },
        body: JSON.stringify({ notes: envelopes }),
        signal: AbortSignal.timeout(20_000),
      });

      const postBody = (await postRes.json().catch(() => ({}))) as SyncApiResponse;
      if (!postRes.ok || !postBody.ok) {
        throw new Error(postBody.error || `Sync POST failed (HTTP ${postRes.status}).`);
      }

      this.state = 'synced';
      this.lastSyncedAt = new Date().toISOString();
      this.lastMergedCount = toUpsertLocal.length;
      this.lastError = null;
      this.emitStatus();
      return this.getStatus();
    } catch (err) {
      this.state = 'error';
      this.lastError = err instanceof Error ? err.message : 'Sync failed.';
      this.emitStatus();
      return this.getStatus();
    } finally {
      this.inFlight = false;
    }
  }

  startBackgroundLoop(): void {
    this.stop();
    const settings = new SettingsRepository(getDatabase()).getAll();
    if (!settings.syncEnabled || !settings.syncUrl) {
      this.state = 'disabled';
      return;
    }
    this.state = 'idle';
    void this.syncNow();
    this.intervalTimer = setInterval(() => {
      void this.syncNow();
    }, SYNC_INTERVAL_MS);
    this.intervalTimer.unref?.();
  }

  stop(): void {
    if (this.intervalTimer) {
      clearInterval(this.intervalTimer);
      this.intervalTimer = null;
    }
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
  }
}
