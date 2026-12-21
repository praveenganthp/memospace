import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  closeDatabase,
  getDatabase,
  getDatabaseSizeBytes,
  openDatabase,
} from '../electron/database/connection';
import { NotesRepository } from '../electron/database/notes.repository';
import { SettingsRepository } from '../electron/database/settings.repository';
import { BackupService } from '../electron/services/backup.service';
import { TrashCleanupService } from '../electron/services/trash-cleanup.service';

describe('MemoSpace SQLite Persistence & Core Workflows', () => {
  let tmpDir: string;
  let dbPath: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'memospace-test-'));
    dbPath = path.join(tmpDir, 'memospace.db');
    process.env.MEMOSPACE_DB_PATH = dbPath;
    openDatabase(dbPath);
  });

  afterEach(() => {
    closeDatabase();
    delete process.env.MEMOSPACE_DB_PATH;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('1. creates a note with defaults and prevents duplicate rapid creation by id', () => {
    const repo = new NotesRepository(getDatabase());
    const fixedTime = new Date('2026-12-21T10:00:00.000Z');

    const created = repo.create(
      {
        id: 'note-1',
        title: 'Sprint Plan',
        content: 'Ship MemoSpace',
        theme: 'ocean-blue',
        category: 'work',
      },
      fixedTime
    );

    expect(created.id).toBe('note-1');
    expect(created.title).toBe('Sprint Plan');
    expect(created.theme).toBe('ocean-blue');
    expect(created.category).toBe('work');
    expect(created.createdAt).toBe(fixedTime.toISOString());
    expect(created.isPinned).toBe(false);
    expect(created.deletedAt).toBeNull();

    // Duplicate create with same id returns existing without throwing or duplicating
    const duplicate = repo.create({ id: 'note-1', title: 'Should Not Overwrite' }, fixedTime);
    expect(duplicate.title).toBe('Sprint Plan');
    expect(repo.listActive()).toHaveLength(1);
  });

  it('2 & 3. edits and saves note content and updates updated_at timestamp', () => {
    const repo = new NotesRepository(getDatabase());
    const t0 = new Date('2026-12-21T10:00:00.000Z');
    const t1 = new Date('2026-12-21T10:05:00.000Z');

    const note = repo.create({ title: 'Draft', content: 'v1' }, t0);
    const updated = repo.update(
      { id: note.id, title: 'Final Title', content: 'v2 saved to SQLite' },
      t1
    );

    expect(updated).not.toBeNull();
    expect(updated?.title).toBe('Final Title');
    expect(updated?.content).toBe('v2 saved to SQLite');
    expect(updated?.createdAt).toBe(t0.toISOString());
    expect(updated?.updatedAt).toBe(t1.toISOString());
  });

  it('4. persists notes, themes, positions, dimensions, and settings across DB restart', () => {
    const notesRepo = new NotesRepository(getDatabase());
    const settingsRepo = new SettingsRepository(getDatabase());

    const created = notesRepo.create({
      title: 'Persistent Note',
      content: 'Survives full restart and shutdown.',
      theme: 'midnight-blue',
      category: 'learning',
      customBackground: '#102030',
      customTextColor: '#ffffff',
      customOpacity: 0.9,
      customBorderRadius: 20,
      customShadowIntensity: 'strong',
      positionX: 342,
      positionY: 187,
      width: 410,
      height: 330,
      isPinned: true,
    });
    settingsRepo.update({
      appearanceMode: 'dark',
      defaultNoteTheme: 'lavender',
      alwaysOnTop: true,
      windowBounds: { x: 100, y: 80, width: 1360, height: 860, isMaximized: false },
    });

    // Simulate full app close & restart
    closeDatabase();
    expect(getDatabaseSizeBytes(dbPath)).toBeGreaterThan(0);
    openDatabase(dbPath);

    const reloadedNotes = new NotesRepository(getDatabase()).listActive();
    expect(reloadedNotes).toHaveLength(1);
    expect(reloadedNotes[0]).toMatchObject({
      id: created.id,
      title: 'Persistent Note',
      content: 'Survives full restart and shutdown.',
      theme: 'midnight-blue',
      category: 'learning',
      customBackground: '#102030',
      customTextColor: '#ffffff',
      customOpacity: 0.9,
      customBorderRadius: 20,
      customShadowIntensity: 'strong',
      positionX: 342,
      positionY: 187,
      width: 410,
      height: 330,
      isPinned: true,
    });

    const reloadedSettings = new SettingsRepository(getDatabase()).getAll();
    expect(reloadedSettings.appearanceMode).toBe('dark');
    expect(reloadedSettings.defaultNoteTheme).toBe('lavender');
    expect(reloadedSettings.alwaysOnTop).toBe(true);
    expect(reloadedSettings.windowBounds).toEqual({
      x: 100,
      y: 80,
      width: 1360,
      height: 860,
      isMaximized: false,
    });
  });

  it('5, 6 & 7. updates theme, position, size, and pin state without rearranging other notes', () => {
    const repo = new NotesRepository(getDatabase());
    const n1 = repo.create({ title: 'A', positionX: 40, positionY: 40, width: 280, height: 260 });
    const n2 = repo.create({ title: 'B', positionX: 360, positionY: 40, width: 300, height: 280 });

    repo.update({ id: n1.id, theme: 'forest-green', isPinned: true });
    repo.update({ id: n2.id, positionX: 512, positionY: 222, width: 380, height: 420 });

    const active = repo.listActive();
    // Pinned first
    expect(active[0].id).toBe(n1.id);
    expect(active[0].theme).toBe('forest-green');
    expect(active[0].isPinned).toBe(true);
    expect(active[0].positionX).toBe(40);

    expect(active[1].id).toBe(n2.id);
    expect(active[1].positionX).toBe(512);
    expect(active[1].positionY).toBe(222);
    expect(active[1].width).toBe(380);
    expect(active[1].height).toBe(420);
  });

  it('8, 9 & 10. soft deletes with 24h expiry, undoes, and restores preserving all fields', () => {
    const repo = new NotesRepository(getDatabase());
    const createdAt = new Date('2026-12-20T08:00:00.000Z');
    const deletedAt = new Date('2026-12-21T12:00:00.000Z');

    const note = repo.create(
      {
        title: 'Important Idea',
        content: 'Do not lose me',
        theme: 'sunset-orange',
        positionX: 250,
        positionY: 190,
        width: 340,
        height: 310,
      },
      createdAt
    );

    const trashed = repo.softDelete(note.id, deletedAt);
    expect(trashed).not.toBeNull();
    expect(trashed?.deletedAt).toBe(deletedAt.toISOString());
    expect(trashed?.expiresAt).toBe(
      new Date(deletedAt.getTime() + 24 * 60 * 60 * 1000).toISOString()
    );
    expect(repo.listActive()).toHaveLength(0);
    expect(repo.listTrashed()).toHaveLength(1);

    // Restore / Undo
    const restored = repo.restore(note.id);
    expect(restored).not.toBeNull();
    expect(restored?.deletedAt).toBeNull();
    expect(restored?.expiresAt).toBeNull();
    expect(restored?.title).toBe('Important Idea');
    expect(restored?.content).toBe('Do not lose me');
    expect(restored?.theme).toBe('sunset-orange');
    expect(restored?.positionX).toBe(250);
    expect(restored?.positionY).toBe(190);
    expect(restored?.width).toBe(340);
    expect(restored?.height).toBe(310);
    expect(restored?.createdAt).toBe(createdAt.toISOString());
  });

  it('11 & 12. expires trashed notes after 24 hours and cleans up after multi-day offline gap', () => {
    const repo = new NotesRepository(getDatabase());
    const t0 = new Date('2026-12-10T09:00:00.000Z');
    const keepNote = repo.create({ title: 'Recent Trash' }, t0);
    const oldNote = repo.create({ title: 'Old Trash' }, t0);
    const activeNote = repo.create({ title: 'Active Forever' }, t0);

    // oldNote deleted 5 days ago; keepNote deleted 12 hours ago relative to startup
    const fiveDaysAgo = new Date('2026-12-16T09:00:00.000Z');
    const twelveHoursAgo = new Date('2026-12-20T21:00:00.000Z');
    const startupNow = new Date('2026-12-21T09:00:00.000Z');

    repo.softDelete(oldNote.id, fiveDaysAgo);
    repo.softDelete(keepNote.id, twelveHoursAgo);

    // Close DB to simulate laptop powered off for days
    closeDatabase();
    openDatabase(dbPath);

    const cleanupService = new TrashCleanupService(() => new NotesRepository(getDatabase()));
    const result = cleanupService.runNow(startupNow);

    expect(result.removedCount).toBe(1);
    expect(result.removedIds).toEqual([oldNote.id]);

    const afterRepo = new NotesRepository(getDatabase());
    expect(afterRepo.getById(oldNote.id)).toBeNull();
    expect(afterRepo.listTrashed().map((n) => n.id)).toEqual([keepNote.id]);
    expect(afterRepo.listActive().map((n) => n.id)).toEqual([activeNote.id]);
  });

  it('13. persists reminders across restarts and prevents duplicate triggers', () => {
    const repo = new NotesRepository(getDatabase());
    const dueTime = new Date('2026-12-21T10:00:00.000Z');
    const checkTime = new Date('2026-12-21T10:01:00.000Z');
    const futureTime = new Date('2026-12-22T10:00:00.000Z');

    const n = repo.create({ title: 'Standup', reminderAt: dueTime.toISOString() });

    closeDatabase();
    openDatabase(dbPath);
    const repo2 = new NotesRepository(getDatabase());

    const due1 = repo2.findDueReminders(checkTime);
    expect(due1.map((x) => x.id)).toEqual([n.id]);

    repo2.markReminderNotified(n.id, checkTime);

    // Second check and restart must NOT fire duplicate notification
    closeDatabase();
    openDatabase(dbPath);
    const repo3 = new NotesRepository(getDatabase());
    expect(repo3.findDueReminders(checkTime)).toHaveLength(0);

    // Updating reminderAt to a new time resets notification flag
    const rescheduled = repo3.update({ id: n.id, reminderAt: futureTime.toISOString() });
    expect(rescheduled?.reminderNotifiedAt).toBeNull();
    expect(repo3.findDueReminders(new Date('2026-12-22T10:05:00.000Z'))).toHaveLength(1);
  });

  it('14. exports and imports JSON safely (skipping duplicates) and backs up / restores SQLite', async () => {
    const backupService = new BackupService();
    const notesRepo = new NotesRepository(getDatabase());
    const settingsRepo = new SettingsRepository(getDatabase());

    notesRepo.create({ id: 'exp-1', title: 'Alpha', content: 'First', theme: 'mint-green' });
    notesRepo.create({ id: 'exp-2', title: 'Beta', content: 'Second', theme: 'lavender' });

    const jsonPath = path.join(tmpDir, 'export.json');
    const exported = backupService.exportNotesToJson(jsonPath, notesRepo, settingsRepo);
    expect(exported.count).toBe(2);

    const dbBackupPath = path.join(tmpDir, 'backup.db');
    const backupRes = await backupService.createDatabaseBackup(dbBackupPath);
    expect(backupRes.sizeBytes).toBeGreaterThan(0);
    expect(fs.existsSync(dbBackupPath)).toBe(true);

    // Delete one note & test JSON import skips existing and restores missing
    notesRepo.permanentDelete('exp-1');
    expect(notesRepo.listActive()).toHaveLength(1);

    const importRes = backupService.importNotesFromJson(jsonPath, notesRepo);
    expect(importRes.importedCount).toBe(1);
    expect(importRes.skippedCount).toBe(1);
    expect(notesRepo.listActive()).toHaveLength(2);

    // Wipe all notes then restore SQLite backup
    notesRepo.permanentDelete('exp-1');
    notesRepo.permanentDelete('exp-2');
    expect(notesRepo.listActive()).toHaveLength(0);

    const restoreRes = backupService.restoreDatabaseBackup(dbBackupPath);
    expect(restoreRes.activeNotesCount).toBe(2);
    expect(new NotesRepository(getDatabase()).listActive()).toHaveLength(2);
  });

  it('15. handles invalid backup files and missing notes gracefully without corrupting DB', () => {
    const backupService = new BackupService();
    const repo = new NotesRepository(getDatabase());
    repo.create({ id: 'safe-note', title: 'Intact' });

    // Corrupted backup file
    const badBackupPath = path.join(tmpDir, 'corrupt.db');
    fs.writeFileSync(badBackupPath, 'not a sqlite database file');
    expect(() => backupService.restoreDatabaseBackup(badBackupPath)).toThrow();

    // Existing database remains completely intact
    expect(new NotesRepository(getDatabase()).getById('safe-note')?.title).toBe('Intact');

    // Missing note operations return null/false safely
    expect(repo.update({ id: 'missing-id', title: 'Nope' })).toBeNull();
    expect(repo.softDelete('missing-id')).toBeNull();
    expect(repo.restore('missing-id')).toBeNull();
    expect(repo.permanentDelete('missing-id')).toBe(false);
  });
});
