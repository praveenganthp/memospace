import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import type {
  AppSettings,
  CreateNoteInput,
  MemoSpaceAPI,
  NoteRecord,
  SyncStatus,
  TrashCleanupResult,
  TrayAction,
  UpdateNoteInput,
} from '../src/types/memospace';

// NOTE: Keep this file completely free of local runtime imports so Electron sandbox: true works safely.

function subscribe<T>(channel: string, callback: (payload: T) => void): () => void {
  const listener = (_event: IpcRendererEvent, payload: T) => callback(payload);
  ipcRenderer.on(channel, listener);
  return () => {
    ipcRenderer.removeListener(channel, listener);
  };
}

const api: MemoSpaceAPI = {
  notes: {
    listActive: () => ipcRenderer.invoke('notes:listActive'),
    listTrashed: () => ipcRenderer.invoke('notes:listTrashed'),
    create: (input?: CreateNoteInput) => ipcRenderer.invoke('notes:create', input),
    update: (input: UpdateNoteInput) => ipcRenderer.invoke('notes:update', input),
    softDelete: (id: string) => ipcRenderer.invoke('notes:softDelete', id),
    restore: (id: string) => ipcRenderer.invoke('notes:restore', id),
    permanentDelete: (id: string) => ipcRenderer.invoke('notes:permanentDelete', id),
    emptyTrash: () => ipcRenderer.invoke('notes:emptyTrash'),
    cleanupExpiredTrash: () => ipcRenderer.invoke('notes:cleanupExpiredTrash'),
  },
  settings: {
    getAll: () => ipcRenderer.invoke('settings:getAll'),
    update: (patch: Partial<AppSettings>) => ipcRenderer.invoke('settings:update', patch),
    getStorageInfo: () => ipcRenderer.invoke('settings:getStorageInfo'),
  },
  system: {
    minimizeWindow: () => ipcRenderer.invoke('system:minimizeWindow'),
    toggleMaximizeWindow: () => ipcRenderer.invoke('system:toggleMaximizeWindow'),
    closeWindow: () => ipcRenderer.invoke('system:closeWindow'),
    isMaximized: () => ipcRenderer.invoke('system:isMaximized'),
    exportJson: () => ipcRenderer.invoke('system:exportJson'),
    importJson: () => ipcRenderer.invoke('system:importJson'),
    createBackup: () => ipcRenderer.invoke('system:createBackup'),
    restoreBackup: () => ipcRenderer.invoke('system:restoreBackup'),
    openDataFolder: () => ipcRenderer.invoke('system:openDataFolder'),
    testNotification: (title: string, body: string) =>
      ipcRenderer.invoke('system:testNotification', title, body),
    getAppVersion: () => ipcRenderer.invoke('system:getAppVersion'),
    onTrayAction: (callback: (action: TrayAction) => void) =>
      subscribe<TrayAction>('tray:action', callback),
    onReminderTriggered: (callback: (note: NoteRecord) => void) =>
      subscribe<NoteRecord>('reminder:triggered', callback),
    onTrashCleaned: (callback: (result: TrashCleanupResult) => void) =>
      subscribe<TrashCleanupResult>('trash:cleaned', callback),
    onMaximizeChanged: (callback: (isMaximized: boolean) => void) =>
      subscribe<boolean>('window:maximizeChanged', callback),
    onFlushBeforeQuit: (callback: () => void) => {
      const listener = () => callback();
      ipcRenderer.on('app:flushBeforeQuit', listener);
      return () => {
        ipcRenderer.removeListener('app:flushBeforeQuit', listener);
      };
    },
    confirmFlushComplete: () => {
      ipcRenderer.send('system:flushComplete');
    },
  },
  sync: {
    getStatus: () => ipcRenderer.invoke('sync:getStatus'),
    configure: (input) => ipcRenderer.invoke('sync:configure', input),
    syncNow: () => ipcRenderer.invoke('sync:syncNow'),
    testConnection: (url, passphrase) => ipcRenderer.invoke('sync:testConnection', url, passphrase),
    onSyncUpdated: (callback: (status: SyncStatus) => void) =>
      subscribe<SyncStatus>('sync:updated', callback),
  },
};

contextBridge.exposeInMainWorld('memoSpace', api);
