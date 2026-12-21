import type Database from 'better-sqlite3';
import { DEFAULT_SETTINGS, type AppSettings } from '../../src/types/memospace';

export class SettingsRepository {
  constructor(private readonly db: Database.Database) {}

  getAll(): AppSettings {
    const rows = this.db.prepare(`SELECT key, value FROM settings`).all() as Array<{
      key: string;
      value: string;
    }>;

    const merged: AppSettings = {
      ...DEFAULT_SETTINGS,
      windowBounds: { ...DEFAULT_SETTINGS.windowBounds },
    };

    for (const row of rows) {
      try {
        const parsed = JSON.parse(row.value);
        if (row.key === 'windowBounds' && parsed && typeof parsed === 'object') {
          merged.windowBounds = { ...DEFAULT_SETTINGS.windowBounds, ...parsed };
        } else if (row.key in merged) {
          (merged as unknown as Record<string, unknown>)[row.key] = parsed;
        }
      } catch {
        // Ignore corrupted individual preference value and fall back to default
      }
    }

    return merged;
  }

  update(patch: Partial<AppSettings>): AppSettings {
    const nowIso = new Date().toISOString();
    const upsert = this.db.prepare(
      `INSERT INTO settings (key, value, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
    );

    const tx = this.db.transaction((entries: Array<[string, unknown]>) => {
      for (const [key, value] of entries) {
        if (value === undefined) continue;
        upsert.run(key, JSON.stringify(value), nowIso);
      }
    });

    const entries = Object.entries(patch).filter(
      ([key, value]) => key in DEFAULT_SETTINGS && value !== undefined
    );
    tx(entries);
    return this.getAll();
  }
}
