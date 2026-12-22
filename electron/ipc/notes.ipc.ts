import { ipcMain } from 'electron';
import { z } from 'zod';
import { getDatabase } from '../database/connection';
import { NotesRepository } from '../database/notes.repository';
import { AutosaveService } from '../services/autosave.service';
import { SyncService } from '../services/sync.service';
import { fail, handleIpc } from './result';

const themeSchema = z.enum([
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

const categorySchema = z.enum([
  'personal',
  'work',
  'learning',
  'ideas',
  'reminders',
  'general',
]);

const shadowSchema = z.enum(['none', 'soft', 'medium', 'strong']);

const colorSchema = z
  .string()
  .max(64)
  .regex(
    /^(#[0-9a-fA-F]{3,8}|rgba?\([\d\s.,%]+\))$/,
    'Color must be a valid hex or rgb/rgba value'
  );

const isoDateOrNullSchema = z
  .string()
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Must be a valid ISO timestamp')
  .nullable();

const createNoteSchema = z
  .object({
    id: z.string().min(1).max(128).optional(),
    title: z.string().max(1000).optional(),
    content: z.string().max(5_000_000).optional(),
    theme: themeSchema.optional(),
    category: categorySchema.optional(),
    customBackground: colorSchema.nullable().optional(),
    customTextColor: colorSchema.nullable().optional(),
    customOpacity: z.number().min(0.15).max(1).nullable().optional(),
    customBorderRadius: z.number().int().min(0).max(40).nullable().optional(),
    customShadowIntensity: shadowSchema.nullable().optional(),
    positionX: z.number().finite().min(-10000).max(20000).optional(),
    positionY: z.number().finite().min(-10000).max(20000).optional(),
    width: z.number().finite().min(180).max(2400).optional(),
    height: z.number().finite().min(140).max(2400).optional(),
    zIndex: z.number().int().min(0).max(1_000_000).optional(),
    isPinned: z.boolean().optional(),
    reminderAt: isoDateOrNullSchema.optional(),
  })
  .optional();

const updateNoteSchema = z.object({
  id: z.string().min(1).max(128),
  title: z.string().max(1000).optional(),
  content: z.string().max(5_000_000).optional(),
  theme: themeSchema.optional(),
  category: categorySchema.optional(),
  customBackground: colorSchema.nullable().optional(),
  customTextColor: colorSchema.nullable().optional(),
  customOpacity: z.number().min(0.15).max(1).nullable().optional(),
  customBorderRadius: z.number().int().min(0).max(40).nullable().optional(),
  customShadowIntensity: shadowSchema.nullable().optional(),
  positionX: z.number().finite().min(-10000).max(20000).optional(),
  positionY: z.number().finite().min(-10000).max(20000).optional(),
  width: z.number().finite().min(180).max(2400).optional(),
  height: z.number().finite().min(140).max(2400).optional(),
  zIndex: z.number().int().min(0).max(1_000_000).optional(),
  isPinned: z.boolean().optional(),
  reminderAt: isoDateOrNullSchema.optional(),
  reminderNotifiedAt: isoDateOrNullSchema.optional(),
});

const idSchema = z.string().min(1).max(128);

export function registerNotesIpc(autosave: AutosaveService, syncService?: SyncService): void {
  const repo = () => new NotesRepository(getDatabase());
  const notifyChange = () => {
    autosave.checkpointSoon();
    syncService?.scheduleSyncSoon();
  };

  ipcMain.handle('notes:listActive', () => handleIpc(() => repo().listActive()));
  ipcMain.handle('notes:listTrashed', () => handleIpc(() => repo().listTrashed()));

  ipcMain.handle('notes:create', (_event, rawInput: unknown) =>
    handleIpc(() => {
      const input = createNoteSchema.parse(rawInput);
      const created = repo().create(input);
      notifyChange();
      return created;
    })
  );

  ipcMain.handle('notes:update', (_event, rawInput: unknown) =>
    handleIpc(() => {
      const input = updateNoteSchema.parse(rawInput);
      const updated = repo().update(input);
      if (!updated) {
        throw new Error(`Note not found: ${input.id}`);
      }
      notifyChange();
      return updated;
    })
  );

  ipcMain.handle('notes:softDelete', (_event, rawId: unknown) =>
    handleIpc(() => {
      const id = idSchema.parse(rawId);
      const deleted = repo().softDelete(id);
      if (!deleted) {
        throw new Error(`Note not found: ${id}`);
      }
      notifyChange();
      return deleted;
    })
  );

  ipcMain.handle('notes:restore', (_event, rawId: unknown) =>
    handleIpc(() => {
      const id = idSchema.parse(rawId);
      const restored = repo().restore(id);
      if (!restored) {
        throw new Error(`Note not found: ${id}`);
      }
      notifyChange();
      return restored;
    })
  );

  ipcMain.handle('notes:permanentDelete', (_event, rawId: unknown) => {
    try {
      const id = idSchema.parse(rawId);
      const removed = repo().permanentDelete(id);
      if (!removed) {
        return fail('NOT_FOUND', `Note not found: ${id}`);
      }
      notifyChange();
      return { ok: true, data: { id } };
    } catch (err) {
      return fail('DATABASE_ERROR', err instanceof Error ? err.message : 'Delete failed');
    }
  });

  ipcMain.handle('notes:emptyTrash', () =>
    handleIpc(() => {
      const removedCount = repo().emptyTrash();
      notifyChange();
      return { removedCount };
    })
  );

  ipcMain.handle('notes:cleanupExpiredTrash', () =>
    handleIpc(() => {
      const result = repo().cleanupExpiredTrash();
      if (result.removedCount > 0) autosave.checkpointSoon();
      return result;
    })
  );
}
