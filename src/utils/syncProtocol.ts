import type { NoteRecord } from '../types/memospace';

export interface SyncItemEncrypted {
  id: string;
  updatedAt: string;
  deletedAt: string | null;
  expiresAt: string | null;
  encrypted: true;
  iv: string;
  salt: string;
  ciphertext: string;
}

export interface SyncItemPlain {
  id: string;
  updatedAt: string;
  deletedAt: string | null;
  expiresAt: string | null;
  encrypted: false;
  note: NoteRecord;
}

export type SyncEnvelope = SyncItemEncrypted | SyncItemPlain;

export interface SyncApiResponse {
  ok: boolean;
  serverTime?: string;
  notes?: SyncEnvelope[];
  error?: string;
}

function getWebCrypto(): Crypto {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    return globalThis.crypto;
  }
  throw new Error('Web Crypto API is unavailable in this environment.');
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

/**
 * Derive an auth digest sent in X-MemoSpace-Auth.
 * The raw passphrase NEVER leaves the device.
 */
export async function deriveAuthToken(passphrase: string): Promise<string> {
  const cryptoApi = getWebCrypto();
  const data = new TextEncoder().encode(`memospace-auth-v1:${passphrase}`);
  const digest = await cryptoApi.subtle.digest('SHA-256', data);
  return toHex(new Uint8Array(digest));
}

async function deriveAesKey(passphrase: string, saltBytes: Uint8Array): Promise<CryptoKey> {
  const cryptoApi = getWebCrypto();
  const keyMaterial = await cryptoApi.subtle.importKey(
    'raw',
    new TextEncoder().encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return cryptoApi.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(saltBytes),
      iterations: 100_000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export function normalizeSyncUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Sync URL must be a valid URL (e.g. https://your-site.netlify.app).');
  }
  const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  if (parsed.protocol !== 'https:' && !(isLocal && parsed.protocol === 'http:')) {
    throw new Error('Sync URL must use HTTPS (http:// is allowed only for localhost testing).');
  }
  return parsed.origin;
}

export function getEffectiveRevisionTime(note: { updatedAt: string; deletedAt: string | null }): number {
  const u = Date.parse(note.updatedAt);
  const d = note.deletedAt ? Date.parse(note.deletedAt) : Number.NaN;
  const uSafe = Number.isNaN(u) ? 0 : u;
  const dSafe = Number.isNaN(d) ? 0 : d;
  return Math.max(uSafe, dSafe);
}

export async function encodeNoteForSync(
  note: NoteRecord,
  passphrase: string,
  encrypt: boolean
): Promise<SyncEnvelope> {
  if (!encrypt) {
    return {
      id: note.id,
      updatedAt: note.updatedAt,
      deletedAt: note.deletedAt,
      expiresAt: note.expiresAt,
      encrypted: false,
      note,
    };
  }

  const cryptoApi = getWebCrypto();
  const salt = cryptoApi.getRandomValues(new Uint8Array(16));
  const iv = cryptoApi.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(passphrase, salt);
  const plaintext = new TextEncoder().encode(JSON.stringify(note));
  const cipherBuffer = await cryptoApi.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    key,
    plaintext
  );

  return {
    id: note.id,
    updatedAt: note.updatedAt,
    deletedAt: note.deletedAt,
    expiresAt: note.expiresAt,
    encrypted: true,
    iv: bytesToBase64(iv),
    salt: bytesToBase64(salt),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuffer)),
  };
}

export async function decodeNoteFromSync(
  envelope: SyncEnvelope,
  passphrase: string
): Promise<NoteRecord> {
  if (!envelope.encrypted) {
    return envelope.note;
  }

  const cryptoApi = getWebCrypto();
  const salt = base64ToBytes(envelope.salt);
  const iv = base64ToBytes(envelope.iv);
  const ciphertext = base64ToBytes(envelope.ciphertext);
  const key = await deriveAesKey(passphrase, salt);

  let plainBuffer: ArrayBuffer;
  try {
    plainBuffer = await cryptoApi.subtle.decrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(iv) },
      key,
      toArrayBuffer(ciphertext)
    );
  } catch {
    throw new Error('Failed to decrypt synced note. Check your Sync Passphrase.');
  }

  const parsed = JSON.parse(new TextDecoder().decode(plainBuffer)) as NoteRecord;
  return parsed;
}

/**
 * Deterministic Last-Write-Wins merge by effective revision timestamp.
 * Preserves local desktop coordinates/dimensions when a remote edit happened on mobile.
 */
export function mergeNotes(
  localNotes: NoteRecord[],
  remoteNotes: NoteRecord[]
): { merged: NoteRecord[]; toUpsertLocal: NoteRecord[] } {
  const localMap = new Map<string, NoteRecord>();
  for (const n of localNotes) localMap.set(n.id, n);

  const remoteMap = new Map<string, NoteRecord>();
  for (const n of remoteNotes) remoteMap.set(n.id, n);

  const allIds = new Set<string>([...localMap.keys(), ...remoteMap.keys()]);
  const merged: NoteRecord[] = [];
  const toUpsertLocal: NoteRecord[] = [];

  for (const id of allIds) {
    const local = localMap.get(id);
    const remote = remoteMap.get(id);

    if (local && !remote) {
      merged.push(local);
      continue;
    }

    if (!local && remote) {
      merged.push(remote);
      toUpsertLocal.push(remote);
      continue;
    }

    if (local && remote) {
      const localRev = getEffectiveRevisionTime(local);
      const remoteRev = getEffectiveRevisionTime(remote);

      if (remoteRev > localRev) {
        // Keep local desktop window position/size when remote only changed content/metadata
        const combined: NoteRecord = {
          ...remote,
          positionX: local.positionX,
          positionY: local.positionY,
          width: local.width,
          height: local.height,
        };
        merged.push(combined);
        toUpsertLocal.push(combined);
      } else {
        merged.push(local);
      }
    }
  }

  return { merged, toUpsertLocal };
}
