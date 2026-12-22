import { ipcMain } from 'electron';
import { z } from 'zod';
import { SyncService } from '../services/sync.service';
import { handleIpc } from './result';

const configureSchema = z.object({
  enabled: z.boolean(),
  url: z.string().max(500),
  encrypt: z.boolean(),
  passphrase: z.string().max(256).optional(),
});

const testSchema = z.object({
  url: z.string().min(1).max(500),
  passphrase: z.string().max(256).optional(),
});

export function registerSyncIpc(syncService: SyncService): void {
  ipcMain.handle('sync:getStatus', () => handleIpc(() => syncService.getStatus()));

  ipcMain.handle('sync:configure', (_event, rawInput: unknown) =>
    handleIpc(() => {
      const input = configureSchema.parse(rawInput);
      return syncService.configure(input);
    })
  );

  ipcMain.handle('sync:syncNow', () => handleIpc(() => syncService.syncNow()));

  ipcMain.handle('sync:testConnection', (_event, rawUrl: unknown, rawPassphrase: unknown) =>
    handleIpc(() => {
      const parsed = testSchema.parse({
        url: rawUrl,
        passphrase: rawPassphrase,
      });
      return syncService.testConnection(parsed.url, parsed.passphrase);
    })
  );
}
