import type Database from 'better-sqlite3';

interface Migration {
  version: number;
  name: string;
  up: (db: Database.Database) => void;
}

const migrations: Migration[] = [
  {
    version: 1,
    name: 'initial_schema',
    up: (db) => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
          version INTEGER PRIMARY KEY,
          name TEXT NOT NULL,
          applied_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS notes (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL DEFAULT '',
          content TEXT NOT NULL DEFAULT '',
          theme TEXT NOT NULL DEFAULT 'classic-yellow',
          category TEXT NOT NULL DEFAULT 'general',
          custom_background TEXT,
          custom_text_color TEXT,
          custom_opacity REAL,
          custom_border_radius INTEGER,
          custom_shadow_intensity TEXT,
          position_x REAL NOT NULL DEFAULT 40,
          position_y REAL NOT NULL DEFAULT 40,
          width REAL NOT NULL DEFAULT 292,
          height REAL NOT NULL DEFAULT 268,
          z_index INTEGER NOT NULL DEFAULT 1,
          is_pinned INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          reminder_at TEXT,
          reminder_notified_at TEXT,
          deleted_at TEXT,
          expires_at TEXT
        );

        CREATE INDEX IF NOT EXISTS idx_notes_deleted_at ON notes(deleted_at);
        CREATE INDEX IF NOT EXISTS idx_notes_expires_at ON notes(expires_at);
        CREATE INDEX IF NOT EXISTS idx_notes_reminder_at ON notes(reminder_at);
        CREATE INDEX IF NOT EXISTS idx_notes_is_pinned ON notes(is_pinned);
        CREATE INDEX IF NOT EXISTS idx_notes_updated_at ON notes(updated_at);

        CREATE TABLE IF NOT EXISTS settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `);
    },
  },
];

export function runMigrations(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const getApplied = db.prepare('SELECT version FROM schema_migrations');
  const appliedVersions = new Set(
    (getApplied.all() as Array<{ version: number }>).map((r) => r.version)
  );

  const insertMigration = db.prepare(
    'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)'
  );

  for (const migration of migrations) {
    if (appliedVersions.has(migration.version)) continue;
    const apply = db.transaction(() => {
      migration.up(db);
      insertMigration.run(migration.version, migration.name, new Date().toISOString());
    });
    apply();
  }
}
