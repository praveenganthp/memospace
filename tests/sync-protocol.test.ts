import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { closeDatabase, getDatabase, openDatabase } from '../electron/database/connection';
import { NotesRepository } from '../electron/database/notes.repository';
import type { NoteRecord } from '../src/types/memospace';
import {
  decodeNoteFromSync,
  deriveAuthToken,
  encodeNoteForSync,
  mergeNotes,
  normalizeSyncUrl,
} from '../src/utils/syncProtocol';

function makeNote(overrides: Partial<NoteRecord> = {}): NoteRecord {
  return {
    id: 'n-1',
    title: 'Secret Grocery List',
    content: 'Buy milk and coffee beans',
    theme: 'classic-yellow',
    category: 'personal',
    customBackground: null,
    customTextColor: null,
    customOpacity: null,
    customBorderRadius: null,
    customShadowIntensity: null,
    positionX: 120,
    positionY: 80,
    width: 300,
    height: 260,
    zIndex: 1,
    isPinned: false,
    createdAt: '2026-12-22T10:00:00.000Z',
    updatedAt: '2026-12-22T10:00:00.000Z',
    reminderAt: null,
    reminderNotifiedAt: null,
    deletedAt: null,
    expiresAt: null,
    ...overrides,
  };
}

describe('MemoSpace E2E Sync Protocol', () => {
  it('derives deterministic auth token without exposing raw passphrase', async () => {
    const pass = 'my-super-secret-passphrase';
    const token1 = await deriveAuthToken(pass);
    const token2 = await deriveAuthToken(pass);
    const other = await deriveAuthToken('different-passphrase');
    expect(token1).toBe(token2);
    expect(token1).not.toBe(pass);
    expect(token1).not.toBe(other);
    expect(token1).toMatch(/^[0-9a-f]{64}$/);
  });

  it('encrypts and decrypts note payload with AES-256-GCM and hides plaintext', async () => {
    const note = makeNote();
    const env = await encodeNoteForSync(note, 'horse-battery-staple', true);

    expect(env.encrypted).toBe(true);
    if (!env.encrypted) return;
    expect(env.ciphertext).not.toContain('Secret Grocery List');
    expect(env.ciphertext).not.toContain('coffee beans');

    const decoded = await decodeNoteFromSync(env, 'horse-battery-staple');
    expect(decoded).toEqual(note);

    await expect(decodeNoteFromSync(env, 'wrong-passphrase')).rejects.toThrow(/decrypt/i);
  });

  it('supports unencrypted envelope mode when user disables E2E toggle', async () => {
    const note = makeNote({ title: 'Plain note' });
    const env = await encodeNoteForSync(note, 'pass', false);
    expect(env.encrypted).toBe(false);
    const decoded = await decodeNoteFromSync(env, 'pass');
    expect(decoded).toEqual(note);
  });

  it('validates HTTPS sync URLs and allows localhost HTTP only for local testing', () => {
    expect(normalizeSyncUrl('https://my-notes.netlify.app/')).toBe('https://my-notes.netlify.app');
    expect(normalizeSyncUrl('http://localhost:8888/api')).toBe('http://localhost:8888');
    expect(() => normalizeSyncUrl('http://example.com')).toThrow(/HTTPS/i);
  });

  it('merges concurrent mobile and desktop edits cleanly using LWW while preserving desktop layout', () => {
    const localOlder = makeNote({
      id: 'shared-1',
      title: 'Old Title',
      content: 'Written on laptop',
      positionX: 450,
      positionY: 220,
      width: 360,
      height: 310,
      updatedAt: '2026-12-22T10:00:00.000Z',
    });
    const remoteNewer = makeNote({
      id: 'shared-1',
      title: 'Edited on Phone',
      content: 'Updated from mobile browser',
      positionX: 40,
      positionY: 40,
      width: 292,
      height: 268,
      updatedAt: '2026-12-22T11:30:00.000Z',
    });
    const localNewer = makeNote({
      id: 'shared-2',
      title: 'Laptop Wins',
      updatedAt: '2026-12-22T12:00:00.000Z',
    });
    const remoteOlder = makeNote({
      id: 'shared-2',
      title: 'Stale Mobile',
      updatedAt: '2026-12-22T09:00:00.000Z',
    });
    const phoneOnly = makeNote({
      id: 'phone-new',
      title: 'Created on Phone',
    });
    const deletedOnPhone = makeNote({
      id: 'del-1',
      deletedAt: '2026-12-22T12:05:00.000Z',
      expiresAt: '2026-12-23T12:05:00.000Z',
      updatedAt: '2026-12-22T10:00:00.000Z',
    });
    const activeOnLaptop = makeNote({
      id: 'del-1',
      updatedAt: '2026-12-22T10:00:00.000Z',
    });

    const { merged, toUpsertLocal } = mergeNotes(
      [localOlder, localNewer, activeOnLaptop],
      [remoteNewer, remoteOlder, phoneOnly, deletedOnPhone]
    );

    expect(merged).toHaveLength(4);
    const shared1 = merged.find((n) => n.id === 'shared-1');
    expect(shared1?.title).toBe('Edited on Phone');
    expect(shared1?.positionX).toBe(450);
    expect(shared1?.width).toBe(360);

    expect(merged.find((n) => n.id === 'shared-2')?.title).toBe('Laptop Wins');
    expect(merged.find((n) => n.id === 'phone-new')?.title).toBe('Created on Phone');
    expect(merged.find((n) => n.id === 'del-1')?.deletedAt).toBe('2026-12-22T12:05:00.000Z');

    expect(toUpsertLocal.map((n) => n.id).sort()).toEqual(['del-1', 'phone-new', 'shared-1']);
  });
});

describe('SQLite Sync Upsert Integration', () => {
  let tmpDir: string;
  let dbPath: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'memospace-sync-test-'));
    dbPath = path.join(tmpDir, 'memospace.db');
    process.env.MEMOSPACE_DB_PATH = dbPath;
    openDatabase(dbPath);
  });

  afterEach(() => {
    closeDatabase();
    delete process.env.MEMOSPACE_DB_PATH;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('upserts remote mobile edits into SQLite and preserves exact remote timestamps', () => {
    const repo = new NotesRepository(getDatabase());
    const original = repo.create(
      { id: 'sync-1', title: 'Initial', content: 'Laptop v1', positionX: 300, positionY: 150 },
      new Date('2026-12-22T09:00:00.000Z')
    );

    const updatedFromPhone = makeNote({
      id: original.id,
      title: 'Phone v2',
      content: 'Updated from mobile',
      positionX: 300,
      positionY: 150,
      updatedAt: '2026-12-22T11:00:00.000Z',
    });
    const newFromPhone = makeNote({
      id: 'sync-2',
      title: 'New Mobile Note',
      content: 'Hello from phone',
      updatedAt: '2026-12-22T11:05:00.000Z',
    });

    const count = repo.upsertSyncedMany([updatedFromPhone, newFromPhone]);
    expect(count).toBe(2);

    const active = repo.listActive();
    expect(active).toHaveLength(2);
    expect(repo.getById('sync-1')?.title).toBe('Phone v2');
    expect(repo.getById('sync-1')?.updatedAt).toBe('2026-12-22T11:00:00.000Z');
    expect(repo.getById('sync-2')?.title).toBe('New Mobile Note');
  });
});
