import Database from 'better-sqlite3';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runMigrations } from './migrations';

let dbInstance: Database.Database | null = null;
let currentDbPath: string | null = null;

export function resolveDefaultDbPath(): string {
  if (process.env.MEMOSPACE_DB_PATH && process.env.MEMOSPACE_DB_PATH.trim().length > 0) {
    return path.resolve(process.env.MEMOSPACE_DB_PATH.trim());
  }
  if (process.platform === 'win32') {
    const appData =
      process.env.APPDATA && process.env.APPDATA.trim().length > 0
        ? process.env.APPDATA.trim()
        : path.join(os.homedir(), 'AppData', 'Roaming');
    return path.join(appData, 'MemoSpace', 'memospace.db');
  }
  if (process.platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Application Support', 'MemoSpace', 'memospace.db');
  }
  const xdgDataHome = process.env.XDG_DATA_HOME;
  const baseDir =
    xdgDataHome && xdgDataHome.trim().length > 0
      ? xdgDataHome.trim()
      : path.join(os.homedir(), '.local', 'share');
  return path.join(baseDir, 'memospace', 'memospace.db');
}

export function getDbPath(): string {
  return currentDbPath ?? resolveDefaultDbPath();
}

export function openDatabase(customPath?: string): Database.Database {
  const targetPath = customPath ? path.resolve(customPath) : resolveDefaultDbPath();
  if (dbInstance && currentDbPath === targetPath && dbInstance.open) {
    return dbInstance;
  }
  if (dbInstance && dbInstance.open) {
    dbInstance.close();
  }

  const dir = path.dirname(targetPath);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });

  const db = new Database(targetPath);
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');

  runMigrations(db);

  dbInstance = db;
  currentDbPath = targetPath;
  return db;
}

export function getDatabase(): Database.Database {
  if (!dbInstance || !dbInstance.open) {
    return openDatabase();
  }
  return dbInstance;
}

export function closeDatabase(): void {
  if (dbInstance && dbInstance.open) {
    try {
      dbInstance.pragma('wal_checkpoint(TRUNCATE)');
    } catch {
      // Best-effort checkpoint during shutdown
    }
    dbInstance.close();
  }
  dbInstance = null;
}

export function getDatabaseSizeBytes(filePath?: string): number {
  const target = filePath ?? getDbPath();
  let total = 0;
  for (const suffix of ['', '-wal', '-shm']) {
    try {
      const stat = fs.statSync(target + suffix);
      total += stat.size;
    } catch {
      // File may not exist
    }
  }
  return total;
}

export function replaceDatabaseFromFile(backupFilePath: string): void {
  const targetPath = getDbPath();
  // Verify backup is a valid SQLite database containing required tables
  const verifyDb = new Database(backupFilePath, { readonly: true, fileMustExist: true });
  try {
    const tables = verifyDb
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('notes', 'settings')")
      .all() as Array<{ name: string }>;
    const tableNames = new Set(tables.map((t) => t.name));
    if (!tableNames.has('notes')) {
      throw new Error('Selected backup file does not contain a valid MemoSpace notes table.');
    }
  } finally {
    verifyDb.close();
  }

  closeDatabase();

  for (const suffix of ['-wal', '-shm']) {
    const walPath = targetPath + suffix;
    if (fs.existsSync(walPath)) {
      fs.rmSync(walPath, { force: true });
    }
  }

  fs.mkdirSync(path.dirname(targetPath), { recursive: true, mode: 0o700 });
  fs.copyFileSync(backupFilePath, targetPath);

  openDatabase(targetPath);
}
