export type NoteThemeId =
  | 'classic-yellow'
  | 'soft-pink'
  | 'ocean-blue'
  | 'mint-green'
  | 'lavender'
  | 'peach'
  | 'dark-graphite'
  | 'midnight-blue'
  | 'forest-green'
  | 'sunset-orange'
  | 'minimal-white'
  | 'transparent-glass';

export type NoteCategory =
  | 'personal'
  | 'work'
  | 'learning'
  | 'ideas'
  | 'reminders'
  | 'general';

export type ShadowIntensity = 'none' | 'soft' | 'medium' | 'strong';

export interface NoteRecord {
  id: string;
  title: string;
  content: string;
  theme: NoteThemeId;
  category: NoteCategory;
  customBackground: string | null;
  customTextColor: string | null;
  customOpacity: number | null;
  customBorderRadius: number | null;
  customShadowIntensity: ShadowIntensity | null;
  positionX: number;
  positionY: number;
  width: number;
  height: number;
  zIndex: number;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
  reminderAt: string | null;
  reminderNotifiedAt: string | null;
  deletedAt: string | null;
  expiresAt: string | null;
}

export interface CreateNoteInput {
  id?: string;
  title?: string;
  content?: string;
  theme?: NoteThemeId;
  category?: NoteCategory;
  customBackground?: string | null;
  customTextColor?: string | null;
  customOpacity?: number | null;
  customBorderRadius?: number | null;
  customShadowIntensity?: ShadowIntensity | null;
  positionX?: number;
  positionY?: number;
  width?: number;
  height?: number;
  zIndex?: number;
  isPinned?: boolean;
  reminderAt?: string | null;
}

export interface UpdateNoteInput {
  id: string;
  title?: string;
  content?: string;
  theme?: NoteThemeId;
  category?: NoteCategory;
  customBackground?: string | null;
  customTextColor?: string | null;
  customOpacity?: number | null;
  customBorderRadius?: number | null;
  customShadowIntensity?: ShadowIntensity | null;
  positionX?: number;
  positionY?: number;
  width?: number;
  height?: number;
  zIndex?: number;
  isPinned?: boolean;
  reminderAt?: string | null;
  reminderNotifiedAt?: string | null;
}

export type AppearanceMode = 'light' | 'dark' | 'system';
export type ReducedMotionPreference = 'system' | 'on' | 'off';

export interface WindowBounds {
  x?: number;
  y?: number;
  width: number;
  height: number;
  isMaximized?: boolean;
}

export interface AppSettings {
  launchAtStartup: boolean;
  minimizeToTray: boolean;
  startMinimized: boolean;
  alwaysOnTop: boolean;
  autoRotateNoteTheme: boolean;
  defaultNoteTheme: NoteThemeId;
  defaultNoteWidth: number;
  defaultNoteHeight: number;
  appearanceMode: AppearanceMode;
  compactMode: boolean;
  animationsEnabled: boolean;
  reducedMotion: ReducedMotionPreference;
  windowBounds: WindowBounds;
  syncEnabled: boolean;
  syncUrl: string;
  syncEncrypt: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  launchAtStartup: false,
  minimizeToTray: true,
  startMinimized: false,
  alwaysOnTop: false,
  autoRotateNoteTheme: true,
  defaultNoteTheme: 'classic-yellow',
  defaultNoteWidth: 292,
  defaultNoteHeight: 268,
  appearanceMode: 'system',
  compactMode: false,
  animationsEnabled: true,
  reducedMotion: 'system',
  windowBounds: {
    width: 1280,
    height: 820,
    isMaximized: false,
  },
  syncEnabled: false,
  syncUrl: '',
  syncEncrypt: true,
};

export interface SyncStatus {
  enabled: boolean;
  url: string;
  encrypt: boolean;
  hasPassphrase: boolean;
  state: 'disabled' | 'idle' | 'syncing' | 'synced' | 'error';
  lastSyncedAt: string | null;
  lastError: string | null;
  lastMergedCount: number;
}

export interface StorageInfo {
  dbPath: string;
  activeNotesCount: number;
  deletedNotesCount: number;
  dbSizeBytes: number;
  autostartFilePath: string;
  autostartEnabled: boolean;
  platform: string;
}

export interface ExportPayload {
  app: 'MemoSpace';
  version: number;
  exportedAt: string;
  notes: NoteRecord[];
  settings?: Partial<AppSettings>;
}

export interface ImportResult {
  importedCount: number;
  skippedCount: number;
  notes: NoteRecord[];
}

export interface BackupResult {
  backupPath: string;
  sizeBytes: number;
  createdAt: string;
}

export interface RestoreResult {
  activeNotesCount: number;
  deletedNotesCount: number;
  restoredFrom: string;
}

export interface TrashCleanupResult {
  removedCount: number;
  removedIds: string[];
  ranAt: string;
}

export type IpcErrorCode =
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'DATABASE_ERROR'
  | 'IO_ERROR'
  | 'CANCELLED'
  | 'INTERNAL_ERROR';

export interface IpcError {
  code: IpcErrorCode;
  message: string;
}

export type IpcResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: IpcError };

export interface MemoSpaceAPI {
  notes: {
    listActive: () => Promise<IpcResult<NoteRecord[]>>;
    listTrashed: () => Promise<IpcResult<NoteRecord[]>>;
    create: (input?: CreateNoteInput) => Promise<IpcResult<NoteRecord>>;
    update: (input: UpdateNoteInput) => Promise<IpcResult<NoteRecord>>;
    softDelete: (id: string) => Promise<IpcResult<NoteRecord>>;
    restore: (id: string) => Promise<IpcResult<NoteRecord>>;
    permanentDelete: (id: string) => Promise<IpcResult<{ id: string }>>;
    emptyTrash: () => Promise<IpcResult<{ removedCount: number }>>;
    cleanupExpiredTrash: () => Promise<IpcResult<TrashCleanupResult>>;
  };
  settings: {
    getAll: () => Promise<IpcResult<AppSettings>>;
    update: (patch: Partial<AppSettings>) => Promise<IpcResult<AppSettings>>;
    getStorageInfo: () => Promise<IpcResult<StorageInfo>>;
  };
  system: {
    minimizeWindow: () => Promise<IpcResult<void>>;
    toggleMaximizeWindow: () => Promise<IpcResult<{ isMaximized: boolean }>>;
    closeWindow: () => Promise<IpcResult<void>>;
    isMaximized: () => Promise<IpcResult<boolean>>;
    exportJson: () => Promise<IpcResult<{ filePath: string; count: number }>>;
    importJson: () => Promise<IpcResult<ImportResult>>;
    createBackup: () => Promise<IpcResult<BackupResult>>;
    restoreBackup: () => Promise<IpcResult<RestoreResult>>;
    openDataFolder: () => Promise<IpcResult<void>>;
    testNotification: (title: string, body: string) => Promise<IpcResult<void>>;
    getAppVersion: () => Promise<IpcResult<string>>;
    onTrayAction: (callback: (action: TrayAction) => void) => () => void;
    onReminderTriggered: (callback: (note: NoteRecord) => void) => () => void;
    onTrashCleaned: (callback: (result: TrashCleanupResult) => void) => () => void;
    onMaximizeChanged: (callback: (isMaximized: boolean) => void) => () => void;
    onFlushBeforeQuit: (callback: () => void) => () => void;
    confirmFlushComplete: () => void;
  };
  sync: {
    getStatus: () => Promise<IpcResult<SyncStatus>>;
    configure: (input: {
      enabled: boolean;
      url: string;
      encrypt: boolean;
      passphrase?: string;
    }) => Promise<IpcResult<SyncStatus>>;
    syncNow: () => Promise<IpcResult<SyncStatus>>;
    testConnection: (url: string, passphrase?: string) => Promise<IpcResult<{ ok: boolean; configured: boolean }>>;
    onSyncUpdated: (callback: (status: SyncStatus) => void) => () => void;
  };
}

export type TrayAction = 'new-note' | 'open-settings' | 'focus-window';

export const NOTE_CATEGORIES: Array<{ id: NoteCategory; label: string }> = [
  { id: 'general', label: 'General' },
  { id: 'personal', label: 'Personal' },
  { id: 'work', label: 'Work' },
  { id: 'learning', label: 'Learning' },
  { id: 'ideas', label: 'Ideas' },
  { id: 'reminders', label: 'Reminders' },
];
