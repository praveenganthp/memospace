import { app, BrowserWindow, nativeTheme, session } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { getDatabase, openDatabase } from './database/connection';
import { NotesRepository } from './database/notes.repository';
import { SettingsRepository } from './database/settings.repository';
import { registerNotesIpc } from './ipc/notes.ipc';
import { registerSettingsIpc } from './ipc/settings.ipc';
import { registerSyncIpc } from './ipc/sync.ipc';
import { registerSystemIpc } from './ipc/system.ipc';
import { AutosaveService } from './services/autosave.service';
import { AutostartService } from './services/autostart.service';
import { BackupService } from './services/backup.service';
import { ReminderService } from './services/reminder.service';
import { SyncService } from './services/sync.service';
import { TrashCleanupService } from './services/trash-cleanup.service';
import { TrayService } from './services/tray.service';
import type {
  AppSettings,
  NoteRecord,
  SyncStatus,
  TrashCleanupResult,
  TrayAction,
} from '../src/types/memospace';

app.setName('MemoSpace');

// Ensure single running instance
const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) {
  app.quit();
}

let mainWindow: BrowserWindow | null = null;
let trayService: TrayService | null = null;
let trashCleanupService: TrashCleanupService | null = null;
let reminderService: ReminderService | null = null;
let syncService: SyncService | null = null;
const autosaveService = new AutosaveService();
const autostartService = new AutostartService();
const backupService = new BackupService();

let isQuitting = false;
let flushResolver: (() => void) | null = null;
let boundsSaveTimer: NodeJS.Timeout | null = null;

function resolveAssetPath(filename: string): string {
  const candidates = [
    path.join(process.resourcesPath ?? '', 'assets', filename),
    path.join(app.getAppPath(), 'assets', filename),
    path.join(__dirname, '..', '..', 'assets', filename),
  ];
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return candidates[1];
}

function getSettings(): AppSettings {
  return new SettingsRepository(getDatabase()).getAll();
}

function saveWindowBounds(): void {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  try {
    const isMaximized = mainWindow.isMaximized();
    const bounds = isMaximized ? mainWindow.getNormalBounds() : mainWindow.getBounds();
    new SettingsRepository(getDatabase()).update({
      windowBounds: {
        x: bounds.x,
        y: bounds.y,
        width: bounds.width,
        height: bounds.height,
        isMaximized,
      },
    });
  } catch (err) {
    console.error('[MemoSpace] Failed saving window bounds:', err);
  }
}

function scheduleBoundsSave(): void {
  if (boundsSaveTimer) clearTimeout(boundsSaveTimer);
  boundsSaveTimer = setTimeout(() => {
    boundsSaveTimer = null;
    saveWindowBounds();
  }, 400);
}

function showAndFocusWindow(): void {
  if (!mainWindow) {
    createMainWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  if (!mainWindow.isVisible()) mainWindow.show();
  mainWindow.focus();
  trayService?.refreshMenu();
}

function toggleWindowVisibility(): void {
  if (!mainWindow) {
    createMainWindow();
    return;
  }
  if (mainWindow.isVisible() && !mainWindow.isMinimized()) {
    mainWindow.hide();
  } else {
    showAndFocusWindow();
  }
  trayService?.refreshMenu();
}

function sendToRenderer<T>(channel: string, payload?: T): void {
  if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.webContents.isDestroyed()) {
    if (payload === undefined) {
      mainWindow.webContents.send(channel);
    } else {
      mainWindow.webContents.send(channel, payload);
    }
  }
}

async function waitForRendererFlush(timeoutMs = 1500): Promise<void> {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      flushResolver = null;
      resolve();
    };
    flushResolver = finish;
    setTimeout(finish, timeoutMs);
    sendToRenderer('app:flushBeforeQuit');
  });
}

async function initiateQuit(): Promise<void> {
  if (isQuitting) return;
  isQuitting = true;
  await waitForRendererFlush();
  saveWindowBounds();
  trashCleanupService?.stop();
  reminderService?.stop();
  syncService?.stop();
  trayService?.destroy();
  autosaveService.shutdown();
  app.quit();
}

function blockExternalNetwork(): void {
  const isDev = process.env.MEMOSPACE_DEV === '1';
  session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
    const url = details.url;
    if (url.startsWith('file://') || url.startsWith('data:') || url.startsWith('blob:')) {
      callback({ cancel: false });
      return;
    }
    if (
      isDev &&
      (url.startsWith('http://127.0.0.1:5173') || url.startsWith('ws://127.0.0.1:5173'))
    ) {
      callback({ cancel: false });
      return;
    }
    // Enforce 100% offline local-first guarantee
    callback({ cancel: true });
  });

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const csp = isDev
      ? "default-src 'self' http://127.0.0.1:5173 ws://127.0.0.1:5173; script-src 'self' 'unsafe-inline' http://127.0.0.1:5173; style-src 'self' 'unsafe-inline' http://127.0.0.1:5173; img-src 'self' data:; font-src 'self' data:; connect-src 'self' http://127.0.0.1:5173 ws://127.0.0.1:5173; object-src 'none'; frame-src 'none';"
      : "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'none'; object-src 'none'; frame-src 'none'; base-uri 'none';";
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [csp],
      },
    });
  });
}

function createMainWindow(): void {
  const settings = getSettings();
  const bounds = settings.windowBounds;
  const iconPath = resolveAssetPath('icon.png');

  mainWindow = new BrowserWindow({
    width: bounds.width || 1280,
    height: bounds.height || 820,
    ...(typeof bounds.x === 'number' && typeof bounds.y === 'number'
      ? { x: bounds.x, y: bounds.y }
      : {}),
    minWidth: 760,
    minHeight: 520,
    frame: false,
    show: false,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#111318' : '#F4F5F7',
    alwaysOnTop: settings.alwaysOnTop,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      spellcheck: true,
    },
  });

  if (bounds.isMaximized) {
    mainWindow.maximize();
  }

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    const isDev = process.env.MEMOSPACE_DEV === '1';
    if (isDev && targetUrl.startsWith('http://127.0.0.1:5173')) return;
    if (targetUrl.startsWith('file://')) return;
    event.preventDefault();
  });

  mainWindow.once('ready-to-show', () => {
    if (!mainWindow) return;
    if (!settings.startMinimized) {
      mainWindow.show();
    }
    trayService?.refreshMenu();
  });

  mainWindow.on('move', scheduleBoundsSave);
  mainWindow.on('resize', scheduleBoundsSave);
  mainWindow.on('maximize', () => {
    sendToRenderer('window:maximizeChanged', true);
    scheduleBoundsSave();
  });
  mainWindow.on('unmaximize', () => {
    sendToRenderer('window:maximizeChanged', false);
    scheduleBoundsSave();
  });
  mainWindow.on('blur', () => {
    sendToRenderer('app:flushBeforeQuit');
    autosaveService.checkpointSoon();
  });
  mainWindow.on('show', () => trayService?.refreshMenu());
  mainWindow.on('hide', () => trayService?.refreshMenu());

  mainWindow.on('close', (event) => {
    saveWindowBounds();
    if (!isQuitting && getSettings().minimizeToTray && trayService) {
      event.preventDefault();
      sendToRenderer('app:flushBeforeQuit');
      mainWindow?.hide();
      trayService?.refreshMenu();
      return;
    }
    if (!isQuitting) {
      event.preventDefault();
      void initiateQuit();
    }
  });

  const isDev = process.env.MEMOSPACE_DEV === '1';
  if (isDev) {
    void mainWindow.loadURL('http://127.0.0.1:5173');
  } else {
    const indexPath = path.join(app.getAppPath(), 'dist', 'index.html');
    void mainWindow.loadFile(indexPath);
  }
}

app.on('second-instance', () => {
  showAndFocusWindow();
});

app.whenReady().then(() => {
  if (!hasSingleInstanceLock) return;

  // Open persistent local SQLite database
  openDatabase();
  const getNotesRepo = () => new NotesRepository(getDatabase());
  const appIconPath = resolveAssetPath('icon.png');
  const trayIconPath = resolveAssetPath('tray-icon.png');

  blockExternalNetwork();

  // Start background trash expiration cleanup (runs immediately on startup!)
  trashCleanupService = new TrashCleanupService(
    getNotesRepo,
    (result: TrashCleanupResult) => {
      sendToRenderer('trash:cleaned', result);
    }
  );

  // Start offline reminder scheduler (runs immediately on startup!)
  reminderService = new ReminderService(
    getNotesRepo,
    appIconPath,
    (note: NoteRecord) => {
      sendToRenderer('reminder:triggered', note);
    },
    () => {
      showAndFocusWindow();
    }
  );

  // Start opt-in Netlify sync service (does nothing unless user enables Sync in Settings)
  syncService = new SyncService((status: SyncStatus) => {
    sendToRenderer('sync:updated', status);
  });

  // Register IPC handlers
  registerNotesIpc(autosaveService, syncService);
  registerSyncIpc(syncService);
  registerSettingsIpc(autostartService, appIconPath, (settings, patch) => {
    if (patch.alwaysOnTop !== undefined && mainWindow) {
      mainWindow.setAlwaysOnTop(settings.alwaysOnTop);
    }
    if (patch.appearanceMode !== undefined) {
      nativeTheme.themeSource = settings.appearanceMode;
    }
  });
  registerSystemIpc(
    () => mainWindow,
    backupService,
    reminderService,
    () => {
      flushResolver?.();
    }
  );

  // Apply stored native theme preference
  const initialSettings = getSettings();
  nativeTheme.themeSource = initialSettings.appearanceMode;

  trashCleanupService.start();
  reminderService.start();
  syncService.startBackgroundLoop();

  // Create main desktop window
  createMainWindow();

  // Create system tray icon
  try {
    trayService = new TrayService(trayIconPath, {
      isWindowVisible: () => Boolean(mainWindow?.isVisible() && !mainWindow?.isMinimized()),
      onShowWindow: () => showAndFocusWindow(),
      onToggleWindow: () => toggleWindowVisibility(),
      onAction: (action: TrayAction) => {
        sendToRenderer('tray:action', action);
      },
      onQuit: () => {
        void initiateQuit();
      },
    });
    trayService.create();
  } catch (err) {
    console.warn('[MemoSpace] System tray unavailable:', err);
    trayService = null;
  }
});

app.on('before-quit', (event) => {
  if (!isQuitting) {
    event.preventDefault();
    void initiateQuit();
  }
});

app.on('window-all-closed', () => {
  if (isQuitting) {
    app.quit();
  }
});
