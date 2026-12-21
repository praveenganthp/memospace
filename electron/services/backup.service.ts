import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import {
  getDatabase,
  replaceDatabaseFromFile,
} from '../database/connection';
import { NotesRepository } from '../database/notes.repository';
import { SettingsRepository } from '../database/settings.repository';
import type {
  BackupResult,
  ExportPayload,
  ImportResult,
  NoteRecord,
  RestoreResult,
} from '../../src/types/memospace';

const noteThemeSchema = z.enum([
  'classic-yellow',
  'soft-pink',
  'ocean-blue',
  'mint-green',
  'lavender',
  'peach',
  'dark-graphite',
  'midnight-blue',
  'forest-green',
  'sunset-orange',
  'minimal-white',
  'transparent-glass',
]);

const noteCategorySchema = z.enum([
  'personal',
  'work',
  'learning',
  'ideas',
  'reminders',
  'general',
]);

const shadowIntensitySchema = z.enum(['none', 'soft', 'medium', 'strong']);

const importedNoteSchema = z.object({
  id: z.string().min(1).max(128),
  title: z.string().max(1000).default(''),
  content: z.string().max(5_000_000).default(''),
  theme: noteThemeSchema.default('classic-yellow'),
  category: noteCategorySchema.default('general'),
  customBackground: z.string().max(64).nullable().default(null),
  customTextColor: z.string().max(64).nullable().default(null),
  customOpacity: z.number().min(0.15).max(1).nullable().default(null),
  customBorderRadius: z.number().min(0).max(40).nullable().default(null),
  customShadowIntensity: shadowIntensitySchema.nullable().default(null),
  positionX: z.number().finite().default(40),
  positionY: z.number().finite().default(40),
  width: z.number().min(180).max(2000).default(292),
  height: z.number().min(140).max(2000).default(268),
  zIndex: z.number().int().min(0).default(1),
  isPinned: z.boolean().default(false),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
  reminderAt: z.string().nullable().default(null),
  reminderNotifiedAt: z.string().nullable().default(null),
  deletedAt: z.string().nullable().default(null),
  expiresAt: z.string().nullable().default(null),
});

const exportFileSchema = z.object({
  app: z.string().optional(),
  version: z.number().optional(),
  notes: z.array(importedNoteSchema),
});

export class BackupService {
  exportNotesToJson(
    filePath: string,
    notesRepo: NotesRepository,
    settingsRepo: SettingsRepository
  ): { filePath: string; count: number } {
    const notes = notesRepo.getAll();
    const settings = settingsRepo.getAll();
    const payload: ExportPayload = {
      app: 'MemoSpace',
      version: 1,
      exportedAt: new Date().toISOString(),
      notes,
      settings,
    };

    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf8');
    return { filePath, count: notes.length };
  }

  importNotesFromJson(filePath: string, notesRepo: NotesRepository): ImportResult {
    const raw = fs.readFileSync(filePath, 'utf8');
    const json = JSON.parse(raw);

    let validatedNotes: NoteRecord[];
    if (Array.isArray(json)) {
      validatedNotes = z.array(importedNoteSchema).parse(json);
    } else {
      const parsed = exportFileSchema.parse(json);
      validatedNotes = parsed.notes;
    }

    const { imported, skipped } = notesRepo.upsertMany(validatedNotes);
    return {
      importedCount: imported,
      skippedCount: skipped,
      notes: notesRepo.listActive(),
    };
  }

  async createDatabaseBackup(filePath: string): Promise<BackupResult> {
    const db = getDatabase();
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    await db.backup(filePath);
    const stat = fs.statSync(filePath);
    return {
      backupPath: filePath,
      sizeBytes: stat.size,
      createdAt: new Date().toISOString(),
    };
  }

  restoreDatabaseBackup(backupFilePath: string): RestoreResult {
    replaceDatabaseFromFile(backupFilePath);
    const db = getDatabase();
    const repo = new NotesRepository(db);
    const stats = repo.countStats();
    return {
      activeNotesCount: stats.active,
      deletedNotesCount: stats.deleted,
      restoredFrom: backupFilePath,
    };
  }
}
