import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type CreateNoteInput,
  type IpcResult,
  type MemoSpaceAPI,
  type NoteRecord,
  type SyncStatus,
  type UpdateNoteInput,
} from '../types/memospace';
import {
  decodeNoteFromSync,
  deriveAuthToken,
  encodeNoteForSync,
  mergeNotes,
  normalizeSyncUrl,
  type SyncApiResponse,
} from '../utils/syncProtocol';

const NOTES_KEY = 'memospace_web_notes_v1';
const SETTINGS_KEY = 'memospace_web_settings_v1';
const PASS_KEY = 'memospace_web_pass_v1';
const TRASH_RETENTION_MS = 24 * 60 * 60 * 1000;

function ok<T>(data: T): IpcResult<T> {
  return { ok: true, data };
}

function fail<T>(code: 'VALIDATION_ERROR' | 'NOT_FOUND' | 'IO_ERROR' | 'INTERNAL_ERROR', message: string): IpcResult<T> {
  return { ok: false, error: { code, message } };
}

export function isElectronRuntime(): boolean {
  return typeof window !== 'undefined' && Boolean(window.memoSpace);
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value));
}

export function createWebBridge(): MemoSpaceAPI {
  const syncListeners = new Set<(status: SyncStatus) => void>();
  const trashListeners = new Set<(res: { removedCount: number; removedIds: string[]; ranAt: string }) => void>();

  let lastSyncedAt: string | null = null;
  let lastError: string | null = null;
  let lastMergedCount = 0;
  let state: SyncStatus['state'] = 'idle';
  let inFlight = false;
  let syncDebounce: ReturnType<typeof setTimeout> | null = null;
  let syncInterval: ReturnType<typeof setInterval> | null = null;

  const loadAllNotes = (): NoteRecord[] => readJson<NoteRecord[]>(NOTES_KEY, []);
  const saveAllNotes = (notes: NoteRecord[]) => writeJson(NOTES_KEY, notes);

  const loadSettings = (): AppSettings => {
    const saved = readJson<Partial<AppSettings>>(SETTINGS_KEY, {});
    return {
      ...DEFAULT_SETTINGS,
      syncEnabled: true,
      syncUrl: window.location.origin,
      syncEncrypt: true,
      ...saved,
      windowBounds: { ...DEFAULT_SETTINGS.windowBounds, ...(saved.windowBounds ?? {}) },
    };
  };

  const saveSettings = (settings: AppSettings) => writeJson(SETTINGS_KEY, settings);

  const loadPassphrase = (): string | null => {
    try {
      return localStorage.getItem(PASS_KEY);
    } catch {
      return null;
    }
  };

  const savePassphrase = (val: string) => {
    try {
      if (val) localStorage.setItem(PASS_KEY, val);
      else localStorage.removeItem(PASS_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const getSyncStatus = (): SyncStatus => {
    const s = loadSettings();
    const hasPassphrase = Boolean(loadPassphrase());
    return {
      enabled: s.syncEnabled,
      url: s.syncUrl || window.location.origin,
      encrypt: s.syncEncrypt,
      hasPassphrase,
      state: !s.syncEnabled ? 'disabled' : hasPassphrase ? state : 'idle',
      lastSyncedAt,
      lastError,
      lastMergedCount,
    };
  };

  const emitSync = () => {
    const status = getSyncStatus();
    for (const cb of syncListeners) cb(status);
  };

  const cleanupExpired = () => {
    const now = Date.now();
    const all = loadAllNotes();
    const removedIds: string[] = [];
    const kept = all.filter((n) => {
      if (n.deletedAt && n.expiresAt && Date.parse(n.expiresAt) <= now) {
        removedIds.push(n.id);
        return false;
      }
      return true;
    });
    if (removedIds.length > 0) {
      saveAllNotes(kept);
      const result = {
        removedCount: removedIds.length,
        removedIds,
        ranAt: new Date(now).toISOString(),
      };
      for (const cb of trashListeners) cb(result);
    }
    return removedIds;
  };

  const syncNow = async (): Promise<IpcResult<SyncStatus>> => {
    const s = loadSettings();
    if (!s.syncEnabled) {
      state = 'disabled';
      emitSync();
      return ok(getSyncStatus());
    }
    const passphrase = loadPassphrase();
    if (!passphrase) {
      state = 'idle';
      lastError = null;
      emitSync();
      return ok(getSyncStatus());
    }
    if (inFlight) return ok(getSyncStatus());

    inFlight = true;
    state = 'syncing';
    lastError = null;
    emitSync();

    try {
      const origin = normalizeSyncUrl(s.syncUrl || window.location.origin);
      const auth = await deriveAuthToken(passphrase);

      const getRes = await fetch(`${origin}/api/sync`, {
        method: 'GET',
        headers: {
          accept: 'application/json',
          'x-memospace-auth': auth,
        },
      });
      const getBody = (await getRes.json().catch(() => ({}))) as SyncApiResponse;
      if (!getRes.ok || !getBody.ok) {
        throw new Error(getBody.error || `Sync failed (HTTP ${getRes.status}).`);
      }

      const remoteNotes: NoteRecord[] = [];
      for (const env of getBody.notes ?? []) {
        remoteNotes.push(await decodeNoteFromSync(env, passphrase));
      }

      const localNotes = loadAllNotes();
      const { merged, toUpsertLocal } = mergeNotes(localNotes, remoteNotes);
      saveAllNotes(merged);

      const envelopes = await Promise.all(
        merged.map((n) => encodeNoteForSync(n, passphrase, s.syncEncrypt))
      );

      const postRes = await fetch(`${origin}/api/sync`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
          'x-memospace-auth': auth,
        },
        body: JSON.stringify({ notes: envelopes }),
      });
      const postBody = (await postRes.json().catch(() => ({}))) as SyncApiResponse;
      if (!postRes.ok || !postBody.ok) {
        throw new Error(postBody.error || `Sync push failed (HTTP ${postRes.status}).`);
      }

      state = 'synced';
      lastSyncedAt = new Date().toISOString();
      lastMergedCount = toUpsertLocal.length;
      lastError = null;
      emitSync();
      return ok(getSyncStatus());
    } catch (err) {
      state = 'error';
      lastError = err instanceof Error ? err.message : 'Sync failed.';
      emitSync();
      return ok(getSyncStatus());
    } finally {
      inFlight = false;
    }
  };

  const scheduleSyncSoon = () => {
    if (!loadSettings().syncEnabled || !loadPassphrase()) return;
    if (syncDebounce) clearTimeout(syncDebounce);
    syncDebounce = setTimeout(() => {
      syncDebounce = null;
      void syncNow();
    }, 1500);
  };

  // Start background polling for mobile web app
  cleanupExpired();
  syncInterval = setInterval(() => {
    if (document.visibilityState === 'visible') {
      void syncNow();
    }
  }, 20_000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void syncNow();
    }
  });
  void syncInterval;

  // Trigger initial pull when passphrase is already saved
  if (loadPassphrase()) {
    setTimeout(() => void syncNow(), 150);
  }

  return {
    notes: {
      listActive: async () => {
        cleanupExpired();
        const list = loadAllNotes()
          .filter((n) => !n.deletedAt)
          .sort((a, b) => {
            if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
            return a.zIndex - b.zIndex;
          });
        return ok(list);
      },
      listTrashed: async () => {
        cleanupExpired();
        const list = loadAllNotes()
          .filter((n) => Boolean(n.deletedAt))
          .sort((a, b) => (b.deletedAt ?? '').localeCompare(a.deletedAt ?? ''));
        return ok(list);
      },
      create: async (input: CreateNoteInput = {}) => {
        const all = loadAllNotes();
        const id = input.id ?? crypto.randomUUID();
        const existing = all.find((n) => n.id === id);
        if (existing) return ok(existing);

        const now = new Date().toISOString();
        const maxZ = all.reduce((m, n) => Math.max(m, n.zIndex), 0);
        const created: NoteRecord = {
          id,
          title: input.title ?? '',
          content: input.content ?? '',
          theme: input.theme ?? 'classic-yellow',
          category: input.category ?? 'general',
          customBackground: input.customBackground ?? null,
          customTextColor: input.customTextColor ?? null,
          customOpacity: input.customOpacity ?? null,
          customBorderRadius: input.customBorderRadius ?? null,
          customShadowIntensity: input.customShadowIntensity ?? null,
          positionX: input.positionX ?? 40,
          positionY: input.positionY ?? 40,
          width: input.width ?? 292,
          height: input.height ?? 268,
          zIndex: input.zIndex ?? maxZ + 1,
          isPinned: input.isPinned ?? false,
          createdAt: now,
          updatedAt: now,
          reminderAt: input.reminderAt ?? null,
          reminderNotifiedAt: null,
          deletedAt: null,
          expiresAt: null,
        };
        saveAllNotes([...all, created]);
        scheduleSyncSoon();
        return ok(created);
      },
      update: async (input: UpdateNoteInput) => {
        const all = loadAllNotes();
        const idx = all.findIndex((n) => n.id === input.id);
        if (idx === -1) return fail('NOT_FOUND', `Note not found: ${input.id}`);
        const prev = all[idx];
        const isContentChange =
          input.title !== undefined ||
          input.content !== undefined ||
          input.theme !== undefined ||
          input.category !== undefined ||
          input.isPinned !== undefined ||
          input.reminderAt !== undefined;
        const next: NoteRecord = {
          ...prev,
          ...input,
          updatedAt: isContentChange ? new Date().toISOString() : prev.updatedAt,
        };
        all[idx] = next;
        saveAllNotes(all);
        scheduleSyncSoon();
        return ok(next);
      },
      softDelete: async (id: string) => {
        const all = loadAllNotes();
        const idx = all.findIndex((n) => n.id === id);
        if (idx === -1) return fail('NOT_FOUND', `Note not found: ${id}`);
        const now = new Date();
        const next: NoteRecord = {
          ...all[idx],
          deletedAt: now.toISOString(),
          expiresAt: new Date(now.getTime() + TRASH_RETENTION_MS).toISOString(),
        };
        all[idx] = next;
        saveAllNotes(all);
        scheduleSyncSoon();
        return ok(next);
      },
      restore: async (id: string) => {
        const all = loadAllNotes();
        const idx = all.findIndex((n) => n.id === id);
        if (idx === -1) return fail('NOT_FOUND', `Note not found: ${id}`);
        const next: NoteRecord = {
          ...all[idx],
          deletedAt: null,
          expiresAt: null,
          updatedAt: new Date().toISOString(),
        };
        all[idx] = next;
        saveAllNotes(all);
        scheduleSyncSoon();
        return ok(next);
      },
      permanentDelete: async (id: string) => {
        const all = loadAllNotes();
        const next = all.filter((n) => n.id !== id);
        if (next.length === all.length) return fail('NOT_FOUND', `Note not found: ${id}`);
        saveAllNotes(next);
        return ok({ id });
      },
      emptyTrash: async () => {
        const all = loadAllNotes();
        const kept = all.filter((n) => !n.deletedAt);
        const removedCount = all.length - kept.length;
        saveAllNotes(kept);
        return ok({ removedCount });
      },
      cleanupExpiredTrash: async () => {
        const removedIds = cleanupExpired();
        return ok({
          removedCount: removedIds.length,
          removedIds,
          ranAt: new Date().toISOString(),
        });
      },
    },
    settings: {
      getAll: async () => ok(loadSettings()),
      update: async (patch) => {
        const next = { ...loadSettings(), ...patch };
        saveSettings(next);
        return ok(next);
      },
      getStorageInfo: async () => {
        const all = loadAllNotes();
        const raw = localStorage.getItem(NOTES_KEY) ?? '';
        return ok({
          dbPath: 'Browser localStorage + Netlify Sync',
          activeNotesCount: all.filter((n) => !n.deletedAt).length,
          deletedNotesCount: all.filter((n) => Boolean(n.deletedAt)).length,
          dbSizeBytes: new Blob([raw]).size,
          autostartFilePath: 'N/A (Web / Mobile mode)',
          autostartEnabled: false,
          platform: 'web',
        });
      },
    },
    system: {
      minimizeWindow: async () => ok(undefined),
      toggleMaximizeWindow: async () => ok({ isMaximized: false }),
      closeWindow: async () => ok(undefined),
      isMaximized: async () => ok(false),
      exportJson: async () => {
        const payload = {
          app: 'MemoSpace',
          version: 1,
          exportedAt: new Date().toISOString(),
          notes: loadAllNotes(),
          settings: loadSettings(),
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `memospace-export-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        return ok({ filePath: a.download, count: payload.notes.length });
      },
      importJson: async () => {
        return new Promise((resolve) => {
          const input = document.createElement('input');
          input.type = 'file';
          input.accept = '.json,application/json';
          input.onchange = async () => {
            const file = input.files?.[0];
            if (!file) {
              resolve(fail('IO_ERROR', 'No file selected.'));
              return;
            }
            try {
              const parsed = JSON.parse(await file.text()) as { notes?: NoteRecord[] } | NoteRecord[];
              const incoming = Array.isArray(parsed) ? parsed : parsed.notes ?? [];
              const existing = loadAllNotes();
              const ids = new Set(existing.map((n) => n.id));
              let importedCount = 0;
              let skippedCount = 0;
              const next = [...existing];
              for (const n of incoming) {
                if (ids.has(n.id)) skippedCount += 1;
                else {
                  next.push(n);
                  ids.add(n.id);
                  importedCount += 1;
                }
              }
              saveAllNotes(next);
              scheduleSyncSoon();
              resolve(ok({ importedCount, skippedCount, notes: next.filter((x) => !x.deletedAt) }));
            } catch (err) {
              resolve(fail('IO_ERROR', err instanceof Error ? err.message : 'Invalid JSON file.'));
            }
          };
          input.click();
        });
      },
      createBackup: async () => fail('INTERNAL_ERROR', 'SQLite backups are available on desktop. Use Export JSON on web.'),
      restoreBackup: async () => fail('INTERNAL_ERROR', 'SQLite restore is available on desktop. Use Import JSON on web.'),
      openDataFolder: async () => ok(undefined),
      testNotification: async (title, body) => {
        if ('Notification' in window && Notification.permission === 'granted') {
          new Notification(title, { body });
        }
        return ok(undefined);
      },
      getAppVersion: async () => ok('1.1.0-web'),
      onTrayAction: () => () => {},
      onReminderTriggered: () => () => {},
      onTrashCleaned: (cb) => {
        trashListeners.add(cb);
        return () => trashListeners.delete(cb);
      },
      onMaximizeChanged: () => () => {},
      onFlushBeforeQuit: () => () => {},
      confirmFlushComplete: () => {},
    },
    sync: {
      getStatus: async () => ok(getSyncStatus()),
      configure: async (input) => {
        try {
          const normalized = input.url.trim() ? normalizeSyncUrl(input.url) : window.location.origin;
          const next = {
            ...loadSettings(),
            syncEnabled: input.enabled,
            syncUrl: normalized,
            syncEncrypt: input.encrypt,
          };
          saveSettings(next);
          if (input.passphrase !== undefined && input.passphrase.trim()) {
            savePassphrase(input.passphrase.trim());
          } else if (!input.enabled && input.passphrase === '') {
            savePassphrase('');
          }
          emitSync();
          if (input.enabled && loadPassphrase()) {
            await syncNow();
          }
          return ok(getSyncStatus());
        } catch (err) {
          return fail('VALIDATION_ERROR', err instanceof Error ? err.message : 'Invalid sync config.');
        }
      },
      syncNow,
      testConnection: async (rawUrl, passphraseOverride) => {
        try {
          const origin = normalizeSyncUrl(rawUrl || window.location.origin);
          const healthRes = await fetch(`${origin}/api/health`);
          if (!healthRes.ok) throw new Error(`HTTP ${healthRes.status}`);
          const health = (await healthRes.json()) as { ok?: boolean; configured?: boolean };
          if (!health.ok) throw new Error('Invalid health response.');

          const pass = passphraseOverride?.trim() || loadPassphrase();
          if (pass && health.configured) {
            const auth = await deriveAuthToken(pass);
            const authRes = await fetch(`${origin}/api/sync`, {
              headers: { 'x-memospace-auth': auth },
            });
            if (authRes.status === 401) throw new Error('Invalid sync passphrase.');
            if (!authRes.ok) throw new Error(`HTTP ${authRes.status}`);
          }
          return ok({ ok: true, configured: Boolean(health.configured) });
        } catch (err) {
          return fail('IO_ERROR', err instanceof Error ? err.message : 'Connection failed.');
        }
      },
      onSyncUpdated: (cb) => {
        syncListeners.add(cb);
        return () => syncListeners.delete(cb);
      },
    },
  };
}
