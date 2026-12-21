import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import path from 'node:path';
import { z } from 'zod';
import { getDatabase, getDbPath } from '../database/connection';
import { NotesRepository } from '../database/notes.repository';
import { SettingsRepository } from '../database/settings.repository';
import { BackupService } from '../services/backup.service';
import { ReminderService } from '../services/reminder.service';
import { fail, handleIpc } from './result';

const notificationSchema = z.object({
  title: z.string().min(1).max(200),
  body: z.string().min(1).max(500),
});

export function registerSystemIpc(
  getMainWindow: () => BrowserWindow | null,
  backupService: BackupService,
  reminderService: ReminderService,
  onFlushConfirmed: () => void
): void {
  const notesRepo = () => new NotesRepository(getDatabase());
  const settingsRepo = () => new SettingsRepository(getDatabase());

  ipcMain.handle('system:minimizeWindow', () =>
    handleIpc(() => {
      getMainWindow()?.minimize();
    })
  );

  ipcMain.handle('system:toggleMaximizeWindow', () =>
    handleIpc(() => {
      const win = getMainWindow();
      if (!win) return { isMaximized: false };
      if (win.isMaximized()) {
        win.unmaximize();
        return { isMaximized: false };
      }
      win.maximize();
      return { isMaximized: true };
    })
  );

  ipcMain.handle('system:closeWindow', () =>
    handleIpc(() => {
      getMainWindow()?.close();
    })
  );

  ipcMain.handle('system:isMaximized', () =>
    handleIpc(() => getMainWindow()?.isMaximized() ?? false)
  );

  ipcMain.handle('system:exportJson', async () => {
    try {
      const win = getMainWindow();
      const stamp = new Date().toISOString().slice(0, 10);
      const result = await dialog.showSaveDialog(win ?? (undefined as unknown as BrowserWindow), {
        title: 'Export MemoSpace Notes',
        defaultPath: `memospace-export-${stamp}.json`,
        filters: [{ name: 'JSON Files', extensions: ['json'] }],
      });
      if (result.canceled || !result.filePath) {
        return fail('CANCELLED', 'Export cancelled');
      }
      const exported = backupService.exportNotesToJson(
        result.filePath,
        notesRepo(),
        settingsRepo()
      );
      return { ok: true, data: exported };
    } catch (err) {
      return fail('IO_ERROR', err instanceof Error ? err.message : 'Export failed');
    }
  });

  ipcMain.handle('system:importJson', async () => {
    try {
      const win = getMainWindow();
      const result = await dialog.showOpenDialog(win ?? (undefined as unknown as BrowserWindow), {
        title: 'Import MemoSpace Notes',
        properties: ['openFile'],
        filters: [{ name: 'JSON Files', extensions: ['json'] }],
      });
      if (result.canceled || result.filePaths.length === 0) {
        return fail('CANCELLED', 'Import cancelled');
      }
      const imported = backupService.importNotesFromJson(result.filePaths[0], notesRepo());
      return { ok: true, data: imported };
    } catch (err) {
      return fail('IO_ERROR', err instanceof Error ? err.message : 'Import failed');
    }
  });

  ipcMain.handle('system:createBackup', async () => {
    try {
      const win = getMainWindow();
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const result = await dialog.showSaveDialog(win ?? (undefined as unknown as BrowserWindow), {
        title: 'Create Local Database Backup',
        defaultPath: `memospace-backup-${stamp}.db`,
        filters: [{ name: 'SQLite Database', extensions: ['db', 'sqlite'] }],
      });
      if (result.canceled || !result.filePath) {
        return fail('CANCELLED', 'Backup cancelled');
      }
      const backup = await backupService.createDatabaseBackup(result.filePath);
      return { ok: true, data: backup };
    } catch (err) {
      return fail('IO_ERROR', err instanceof Error ? err.message : 'Backup failed');
    }
  });

  ipcMain.handle('system:restoreBackup', async () => {
    try {
      const win = getMainWindow();
      const result = await dialog.showOpenDialog(win ?? (undefined as unknown as BrowserWindow), {
        title: 'Restore Local Database Backup',
        properties: ['openFile'],
        filters: [{ name: 'SQLite Database', extensions: ['db', 'sqlite'] }],
      });
      if (result.canceled || result.filePaths.length === 0) {
        return fail('CANCELLED', 'Restore cancelled');
      }
      const restored = backupService.restoreDatabaseBackup(result.filePaths[0]);
      return { ok: true, data: restored };
    } catch (err) {
      return fail('IO_ERROR', err instanceof Error ? err.message : 'Restore failed');
    }
  });

  ipcMain.handle('system:openDataFolder', () =>
    handleIpc(async () => {
      const dir = path.dirname(getDbPath());
      const errMsg = await shell.openPath(dir);
      if (errMsg) {
        throw new Error(errMsg);
      }
    })
  );

  ipcMain.handle('system:testNotification', (_event, rawTitle: unknown, rawBody: unknown) =>
    handleIpc(() => {
      const parsed = notificationSchema.parse({ title: rawTitle, body: rawBody });
      reminderService.showSimpleNotification(parsed.title, parsed.body);
    })
  );

  ipcMain.handle('system:getAppVersion', () => handleIpc(() => app.getVersion()));

  ipcMain.on('system:flushComplete', () => {
    onFlushConfirmed();
  });
}
