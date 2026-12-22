import { ipcMain } from 'electron';
import { z } from 'zod';
import { getDatabase, getDatabaseSizeBytes, getDbPath } from '../database/connection';
import { NotesRepository } from '../database/notes.repository';
import { SettingsRepository } from '../database/settings.repository';
import { AutostartService } from '../services/autostart.service';
import type { AppSettings, StorageInfo } from '../../src/types/memospace';
import { handleIpc } from './result';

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

const settingsPatchSchema = z
  .object({
    launchAtStartup: z.boolean().optional(),
    minimizeToTray: z.boolean().optional(),
    startMinimized: z.boolean().optional(),
    alwaysOnTop: z.boolean().optional(),
    autoRotateNoteTheme: z.boolean().optional(),
    defaultNoteTheme: themeSchema.optional(),
    defaultNoteWidth: z.number().int().min(200).max(900).optional(),
    defaultNoteHeight: z.number().int().min(160).max(900).optional(),
    appearanceMode: z.enum(['light', 'dark', 'system']).optional(),
    compactMode: z.boolean().optional(),
    animationsEnabled: z.boolean().optional(),
    reducedMotion: z.enum(['system', 'on', 'off']).optional(),
    windowBounds: z
      .object({
        x: z.number().finite().optional(),
        y: z.number().finite().optional(),
        width: z.number().int().min(640).max(5000),
        height: z.number().int().min(480).max(5000),
        isMaximized: z.boolean().optional(),
      })
      .optional(),
    syncEnabled: z.boolean().optional(),
    syncUrl: z.string().max(500).optional(),
    syncEncrypt: z.boolean().optional(),
  })
  .strict();

export function registerSettingsIpc(
  autostart: AutostartService,
  iconPath: string | undefined,
  onSettingsApplied: (settings: AppSettings, patch: Partial<AppSettings>) => void
): void {
  const settingsRepo = () => new SettingsRepository(getDatabase());
  const notesRepo = () => new NotesRepository(getDatabase());

  ipcMain.handle('settings:getAll', () =>
    handleIpc(() => {
      const stored = settingsRepo().getAll();
      // Keep launchAtStartup accurate against the actual XDG desktop file
      const realAutostart = autostart.isEnabled();
      return { ...stored, launchAtStartup: realAutostart };
    })
  );

  ipcMain.handle('settings:update', (_event, rawPatch: unknown) =>
    handleIpc(() => {
      const patch = settingsPatchSchema.parse(rawPatch);
      if (patch.launchAtStartup !== undefined) {
        autostart.setEnabled(patch.launchAtStartup, iconPath);
      }
      const updated = settingsRepo().update(patch);
      const synced: AppSettings = {
        ...updated,
        launchAtStartup: autostart.isEnabled(),
      };
      onSettingsApplied(synced, patch);
      return synced;
    })
  );

  ipcMain.handle('settings:getStorageInfo', () =>
    handleIpc((): StorageInfo => {
      const stats = notesRepo().countStats();
      return {
        dbPath: getDbPath(),
        activeNotesCount: stats.active,
        deletedNotesCount: stats.deleted,
        dbSizeBytes: getDatabaseSizeBytes(),
        autostartFilePath: autostart.getDesktopFilePath(),
        autostartEnabled: autostart.isEnabled(),
        platform: process.platform,
      };
    })
  );
}
