import { getStore } from '@netlify/blobs';
import crypto from 'node:crypto';
import type { Context } from '@netlify/functions';

interface StoredSyncEnvelope {
  id: string;
  updatedAt: string;
  deletedAt: string | null;
  expiresAt: string | null;
  encrypted: boolean;
  iv?: string;
  salt?: string;
  ciphertext?: string;
  note?: Record<string, unknown>;
}

interface SyncStoreDoc {
  updatedAt: string;
  notes: StoredSyncEnvelope[];
}

const STORE_NAME = 'memospace-sync';
const BLOB_KEY = 'workspace-v1';

function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function timingSafeEqualsHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8'));
  } catch {
    return false;
  }
}

function getEffectiveRev(item: { updatedAt: string; deletedAt: string | null }): number {
  const u = Date.parse(item.updatedAt);
  const d = item.deletedAt ? Date.parse(item.deletedAt) : Number.NaN;
  return Math.max(Number.isNaN(u) ? 0 : u, Number.isNaN(d) ? 0 : d);
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

function isValidEnvelope(raw: unknown): raw is StoredSyncEnvelope {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== 'string' || obj.id.length === 0 || obj.id.length > 128) return false;
  if (typeof obj.updatedAt !== 'string' || Number.isNaN(Date.parse(obj.updatedAt))) return false;
  if (obj.deletedAt !== null && obj.deletedAt !== undefined) {
    if (typeof obj.deletedAt !== 'string' || Number.isNaN(Date.parse(obj.deletedAt))) return false;
  }
  if (obj.expiresAt !== null && obj.expiresAt !== undefined) {
    if (typeof obj.expiresAt !== 'string' || Number.isNaN(Date.parse(obj.expiresAt))) return false;
  }
  if (obj.encrypted === true) {
    return (
      typeof obj.iv === 'string' &&
      typeof obj.salt === 'string' &&
      typeof obj.ciphertext === 'string' &&
      obj.ciphertext.length <= 10_000_000
    );
  }
  if (obj.encrypted === false) {
    return Boolean(obj.note && typeof obj.note === 'object');
  }
  return false;
}

function authorize(req: Request): Response | null {
  const secret = process.env.MEMOSPACE_SYNC_SECRET;
  if (!secret || secret.trim().length < 6) {
    return jsonResponse(
      {
        ok: false,
        error:
          'Server is missing MEMOSPACE_SYNC_SECRET env var (minimum 6 characters). Configure it in Netlify Site Settings → Environment Variables.',
      },
      503
    );
  }
  const provided = req.headers.get('x-memospace-auth') ?? '';
  const expected = sha256Hex(`memospace-auth-v1:${secret}`);
  if (!provided || !timingSafeEqualsHex(provided, expected)) {
    return jsonResponse({ ok: false, error: 'Invalid sync passphrase.' }, 401);
  }
  return null;
}

function filterExpired(notes: StoredSyncEnvelope[], nowMs: number): StoredSyncEnvelope[] {
  return notes.filter((n) => {
    if (!n.deletedAt || !n.expiresAt) return true;
    const exp = Date.parse(n.expiresAt);
    return Number.isNaN(exp) || exp > nowMs;
  });
}

export default async (req: Request, _context: Context): Promise<Response> => {
  const authError = authorize(req);
  if (authError) return authError;

  const store = getStore(STORE_NAME);
  const now = new Date();
  const nowMs = now.getTime();

  const existingDoc = (await store.get(BLOB_KEY, { type: 'json' })) as SyncStoreDoc | null;
  const serverNotes = filterExpired(Array.isArray(existingDoc?.notes) ? existingDoc.notes : [], nowMs);

  if (req.method === 'GET') {
    return jsonResponse({
      ok: true,
      serverTime: now.toISOString(),
      notes: serverNotes,
    });
  }

  if (req.method === 'POST') {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return jsonResponse({ ok: false, error: 'Invalid JSON request body.' }, 400);
    }

    if (!body || typeof body !== 'object' || !Array.isArray((body as { notes?: unknown }).notes)) {
      return jsonResponse({ ok: false, error: 'Expected { notes: [] } payload.' }, 400);
    }

    const incomingRaw = (body as { notes: unknown[] }).notes;
    if (incomingRaw.length > 2000) {
      return jsonResponse({ ok: false, error: 'Too many notes in single sync payload.' }, 413);
    }

    const map = new Map<string, StoredSyncEnvelope>();
    for (const item of serverNotes) {
      map.set(item.id, item);
    }

    for (const raw of incomingRaw) {
      if (!isValidEnvelope(raw)) {
        return jsonResponse({ ok: false, error: 'Malformed note envelope in sync payload.' }, 400);
      }
      const prev = map.get(raw.id);
      if (!prev || getEffectiveRev(raw) >= getEffectiveRev(prev)) {
        map.set(raw.id, raw);
      }
    }

    const merged = filterExpired(Array.from(map.values()), nowMs);
    const updatedDoc: SyncStoreDoc = {
      updatedAt: now.toISOString(),
      notes: merged,
    };

    await store.setJSON(BLOB_KEY, updatedDoc);

    return jsonResponse({
      ok: true,
      serverTime: now.toISOString(),
      notes: merged,
    });
  }

  return jsonResponse({ ok: false, error: 'Method not allowed.' }, 405);
};
