import type Database from 'better-sqlite3';
import crypto from 'node:crypto';
import type {
  CreateNoteInput,
  NoteCategory,
  NoteRecord,
  NoteThemeId,
  ShadowIntensity,
  TrashCleanupResult,
  UpdateNoteInput,
} from '../../src/types/memospace';

const TRASH_RETENTION_MS = 24 * 60 * 60 * 1000;

interface NoteRow {
  id: string;
  title: string;
  content: string;
  theme: string;
  category: string;
  custom_background: string | null;
  custom_text_color: string | null;
  custom_opacity: number | null;
  custom_border_radius: number | null;
  custom_shadow_intensity: string | null;
  position_x: number;
  position_y: number;
  width: number;
  height: number;
  z_index: number;
  is_pinned: number;
  created_at: string;
  updated_at: string;
  reminder_at: string | null;
  reminder_notified_at: string | null;
  deleted_at: string | null;
  expires_at: string | null;
}

function mapRow(row: NoteRow): NoteRecord {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    theme: row.theme as NoteThemeId,
    category: (row.category || 'general') as NoteCategory,
    customBackground: row.custom_background,
    customTextColor: row.custom_text_color,
    customOpacity: row.custom_opacity,
    customBorderRadius: row.custom_border_radius,
    customShadowIntensity: row.custom_shadow_intensity as ShadowIntensity | null,
    positionX: row.position_x,
    positionY: row.position_y,
    width: row.width,
    height: row.height,
    zIndex: row.z_index,
    isPinned: row.is_pinned === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    reminderAt: row.reminder_at,
    reminderNotifiedAt: row.reminder_notified_at,
    deletedAt: row.deleted_at,
    expiresAt: row.expires_at,
  };
}

export class NotesRepository {
  constructor(private readonly db: Database.Database) {}

  listActive(): NoteRecord[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM notes
         WHERE deleted_at IS NULL
         ORDER BY is_pinned DESC, z_index ASC, updated_at DESC`
      )
      .all() as NoteRow[];
    return rows.map(mapRow);
  }

  listTrashed(): NoteRecord[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM notes
         WHERE deleted_at IS NOT NULL
         ORDER BY deleted_at DESC`
      )
      .all() as NoteRow[];
    return rows.map(mapRow);
  }

  getAll(): NoteRecord[] {
    const rows = this.db.prepare(`SELECT * FROM notes ORDER BY created_at ASC`).all() as NoteRow[];
    return rows.map(mapRow);
  }

  getById(id: string): NoteRecord | null {
    const row = this.db.prepare(`SELECT * FROM notes WHERE id = ?`).get(id) as NoteRow | undefined;
    return row ? mapRow(row) : null;
  }

  countStats(): { active: number; deleted: number } {
    const row = this.db
      .prepare(
        `SELECT
           SUM(CASE WHEN deleted_at IS NULL THEN 1 ELSE 0 END) AS active,
           SUM(CASE WHEN deleted_at IS NOT NULL THEN 1 ELSE 0 END) AS deleted
         FROM notes`
      )
      .get() as { active: number | null; deleted: number | null };
    return {
      active: row.active ?? 0,
      deleted: row.deleted ?? 0,
    };
  }

  getNextZIndex(): number {
    const row = this.db.prepare(`SELECT COALESCE(MAX(z_index), 0) AS max_z FROM notes`).get() as {
      max_z: number;
    };
    return (row.max_z ?? 0) + 1;
  }

  create(input: CreateNoteInput = {}, now: Date = new Date()): NoteRecord {
    const id = input.id ?? crypto.randomUUID();
    const existing = this.getById(id);
    if (existing) {
      // Idempotency guard to prevent duplicate creation under rapid double-trigger
      return existing;
    }
    const iso = now.toISOString();
    const zIndex = input.zIndex ?? this.getNextZIndex();

    const record: NoteRow = {
      id,
      title: input.title ?? '',
      content: input.content ?? '',
      theme: input.theme ?? 'classic-yellow',
      category: input.category ?? 'general',
      custom_background: input.customBackground ?? null,
      custom_text_color: input.customTextColor ?? null,
      custom_opacity: input.customOpacity ?? null,
      custom_border_radius: input.customBorderRadius ?? null,
      custom_shadow_intensity: input.customShadowIntensity ?? null,
      position_x: input.positionX ?? 40,
      position_y: input.positionY ?? 40,
      width: input.width ?? 292,
      height: input.height ?? 268,
      z_index: zIndex,
      is_pinned: input.isPinned ? 1 : 0,
      created_at: iso,
      updated_at: iso,
      reminder_at: input.reminderAt ?? null,
      reminder_notified_at: null,
      deleted_at: null,
      expires_at: null,
    };

    this.db
      .prepare(
        `INSERT INTO notes (
          id, title, content, theme, category,
          custom_background, custom_text_color, custom_opacity,
          custom_border_radius, custom_shadow_intensity,
          position_x, position_y, width, height, z_index,
          is_pinned, created_at, updated_at, reminder_at,
          reminder_notified_at, deleted_at, expires_at
        ) VALUES (
          @id, @title, @content, @theme, @category,
          @custom_background, @custom_text_color, @custom_opacity,
          @custom_border_radius, @custom_shadow_intensity,
          @position_x, @position_y, @width, @height, @z_index,
          @is_pinned, @created_at, @updated_at, @reminder_at,
          @reminder_notified_at, @deleted_at, @expires_at
        )`
      )
      .run(record);

    return mapRow(record);
  }

  update(input: UpdateNoteInput, now: Date = new Date()): NoteRecord | null {
    const existing = this.db.prepare(`SELECT * FROM notes WHERE id = ?`).get(input.id) as
      | NoteRow
      | undefined;
    if (!existing) return null;

    const updates: string[] = [];
    const params: Record<string, unknown> = { id: input.id };
    let contentChanged = false;

    const assign = (column: string, value: unknown, affectsUpdatedAt = true) => {
      updates.push(`${column} = @${column}`);
      params[column] = value;
      if (affectsUpdatedAt) contentChanged = true;
    };

    if (input.title !== undefined) assign('title', input.title);
    if (input.content !== undefined) assign('content', input.content);
    if (input.theme !== undefined) assign('theme', input.theme);
    if (input.category !== undefined) assign('category', input.category);
    if (input.customBackground !== undefined) assign('custom_background', input.customBackground);
    if (input.customTextColor !== undefined) assign('custom_text_color', input.customTextColor);
    if (input.customOpacity !== undefined) assign('custom_opacity', input.customOpacity);
    if (input.customBorderRadius !== undefined) {
      assign('custom_border_radius', input.customBorderRadius);
    }
    if (input.customShadowIntensity !== undefined) {
      assign('custom_shadow_intensity', input.customShadowIntensity);
    }
    if (input.positionX !== undefined) assign('position_x', input.positionX, false);
    if (input.positionY !== undefined) assign('position_y', input.positionY, false);
    if (input.width !== undefined) assign('width', input.width, false);
    if (input.height !== undefined) assign('height', input.height, false);
    if (input.zIndex !== undefined) assign('z_index', input.zIndex, false);
    if (input.isPinned !== undefined) assign('is_pinned', input.isPinned ? 1 : 0);
    if (input.reminderAt !== undefined) {
      assign('reminder_at', input.reminderAt);
      // If user changes the reminder timestamp to a new value, reset notification flag unless explicitly provided
      if (input.reminderNotifiedAt === undefined && input.reminderAt !== existing.reminder_at) {
        assign('reminder_notified_at', null, false);
      }
    }
    if (input.reminderNotifiedAt !== undefined) {
      assign('reminder_notified_at', input.reminderNotifiedAt, false);
    }

    if (updates.length === 0) {
      return mapRow(existing);
    }

    if (contentChanged) {
      updates.push('updated_at = @updated_at');
      params.updated_at = now.toISOString();
    }

    this.db.prepare(`UPDATE notes SET ${updates.join(', ')} WHERE id = @id`).run(params);
    const updated = this.db.prepare(`SELECT * FROM notes WHERE id = ?`).get(input.id) as NoteRow;
    return mapRow(updated);
  }

  softDelete(id: string, now: Date = new Date()): NoteRecord | null {
    const existing = this.db.prepare(`SELECT * FROM notes WHERE id = ?`).get(id) as
      | NoteRow
      | undefined;
    if (!existing) return null;

    const deletedAt = now.toISOString();
    const expiresAt = new Date(now.getTime() + TRASH_RETENTION_MS).toISOString();

    this.db
      .prepare(`UPDATE notes SET deleted_at = ?, expires_at = ? WHERE id = ?`)
      .run(deletedAt, expiresAt, id);

    const updated = this.db.prepare(`SELECT * FROM notes WHERE id = ?`).get(id) as NoteRow;
    return mapRow(updated);
  }

  restore(id: string): NoteRecord | null {
    const existing = this.db.prepare(`SELECT * FROM notes WHERE id = ?`).get(id) as
      | NoteRow
      | undefined;
    if (!existing) return null;

    this.db
      .prepare(`UPDATE notes SET deleted_at = NULL, expires_at = NULL WHERE id = ?`)
      .run(id);

    const updated = this.db.prepare(`SELECT * FROM notes WHERE id = ?`).get(id) as NoteRow;
    return mapRow(updated);
  }

  permanentDelete(id: string): boolean {
    const result = this.db.prepare(`DELETE FROM notes WHERE id = ?`).run(id);
    return result.changes > 0;
  }

  emptyTrash(): number {
    const result = this.db.prepare(`DELETE FROM notes WHERE deleted_at IS NOT NULL`).run();
    return result.changes;
  }

  cleanupExpiredTrash(now: Date = new Date()): TrashCleanupResult {
    const nowIso = now.toISOString();
    const tx = this.db.transaction(() => {
      const expiredRows = this.db
        .prepare(
          `SELECT id FROM notes
           WHERE deleted_at IS NOT NULL
             AND expires_at IS NOT NULL
             AND expires_at <= ?`
        )
        .all(nowIso) as Array<{ id: string }>;

      if (expiredRows.length === 0) {
        return [] as string[];
      }

      this.db
        .prepare(
          `DELETE FROM notes
           WHERE deleted_at IS NOT NULL
             AND expires_at IS NOT NULL
             AND expires_at <= ?`
        )
        .run(nowIso);

      return expiredRows.map((r) => r.id);
    });

    const removedIds = tx();
    return {
      removedCount: removedIds.length,
      removedIds,
      ranAt: nowIso,
    };
  }

  findDueReminders(now: Date = new Date()): NoteRecord[] {
    const nowIso = now.toISOString();
    const rows = this.db
      .prepare(
        `SELECT * FROM notes
         WHERE deleted_at IS NULL
           AND reminder_at IS NOT NULL
           AND reminder_notified_at IS NULL
           AND reminder_at <= ?
         ORDER BY reminder_at ASC`
      )
      .all(nowIso) as NoteRow[];
    return rows.map(mapRow);
  }

  markReminderNotified(id: string, notifiedAt: Date = new Date()): void {
    this.db
      .prepare(`UPDATE notes SET reminder_notified_at = ? WHERE id = ?`)
      .run(notifiedAt.toISOString(), id);
  }

  upsertMany(records: NoteRecord[]): { imported: number; skipped: number } {
    let imported = 0;
    let skipped = 0;

    const findStmt = this.db.prepare(`SELECT id FROM notes WHERE id = ?`);
    const insertStmt = this.db.prepare(
      `INSERT INTO notes (
        id, title, content, theme, category,
        custom_background, custom_text_color, custom_opacity,
        custom_border_radius, custom_shadow_intensity,
        position_x, position_y, width, height, z_index,
        is_pinned, created_at, updated_at, reminder_at,
        reminder_notified_at, deleted_at, expires_at
      ) VALUES (
        @id, @title, @content, @theme, @category,
        @custom_background, @custom_text_color, @custom_opacity,
        @custom_border_radius, @custom_shadow_intensity,
        @position_x, @position_y, @width, @height, @z_index,
        @is_pinned, @created_at, @updated_at, @reminder_at,
        @reminder_notified_at, @deleted_at, @expires_at
      )`
    );

    const tx = this.db.transaction((items: NoteRecord[]) => {
      for (const note of items) {
        const exists = findStmt.get(note.id);
        if (exists) {
          skipped += 1;
          continue;
        }
        insertStmt.run({
          id: note.id,
          title: note.title ?? '',
          content: note.content ?? '',
          theme: note.theme ?? 'classic-yellow',
          category: note.category ?? 'general',
          custom_background: note.customBackground ?? null,
          custom_text_color: note.customTextColor ?? null,
          custom_opacity: note.customOpacity ?? null,
          custom_border_radius: note.customBorderRadius ?? null,
          custom_shadow_intensity: note.customShadowIntensity ?? null,
          position_x: note.positionX ?? 40,
          position_y: note.positionY ?? 40,
          width: note.width ?? 292,
          height: note.height ?? 268,
          z_index: note.zIndex ?? 1,
          is_pinned: note.isPinned ? 1 : 0,
          created_at: note.createdAt || new Date().toISOString(),
          updated_at: note.updatedAt || new Date().toISOString(),
          reminder_at: note.reminderAt ?? null,
          reminder_notified_at: note.reminderNotifiedAt ?? null,
          deleted_at: note.deletedAt ?? null,
          expires_at: note.expiresAt ?? null,
        });
        imported += 1;
      }
    });

    tx(records);
    return { imported, skipped };
  }

  /**
   * Insert or update synced notes inside one transaction.
   * Preserves exact remote timestamps so LWW sync stays deterministic.
   */
  upsertSyncedMany(records: NoteRecord[]): number {
    if (records.length === 0) return 0;

    const upsertStmt = this.db.prepare(
      `INSERT INTO notes (
        id, title, content, theme, category,
        custom_background, custom_text_color, custom_opacity,
        custom_border_radius, custom_shadow_intensity,
        position_x, position_y, width, height, z_index,
        is_pinned, created_at, updated_at, reminder_at,
        reminder_notified_at, deleted_at, expires_at
      ) VALUES (
        @id, @title, @content, @theme, @category,
        @custom_background, @custom_text_color, @custom_opacity,
        @custom_border_radius, @custom_shadow_intensity,
        @position_x, @position_y, @width, @height, @z_index,
        @is_pinned, @created_at, @updated_at, @reminder_at,
        @reminder_notified_at, @deleted_at, @expires_at
      )
      ON CONFLICT(id) DO UPDATE SET
        title = excluded.title,
        content = excluded.content,
        theme = excluded.theme,
        category = excluded.category,
        custom_background = excluded.custom_background,
        custom_text_color = excluded.custom_text_color,
        custom_opacity = excluded.custom_opacity,
        custom_border_radius = excluded.custom_border_radius,
        custom_shadow_intensity = excluded.custom_shadow_intensity,
        position_x = excluded.position_x,
        position_y = excluded.position_y,
        width = excluded.width,
        height = excluded.height,
        z_index = excluded.z_index,
        is_pinned = excluded.is_pinned,
        updated_at = excluded.updated_at,
        reminder_at = excluded.reminder_at,
        reminder_notified_at = excluded.reminder_notified_at,
        deleted_at = excluded.deleted_at,
        expires_at = excluded.expires_at`
    );

    const tx = this.db.transaction((items: NoteRecord[]) => {
      for (const note of items) {
        upsertStmt.run({
          id: note.id,
          title: note.title ?? '',
          content: note.content ?? '',
          theme: note.theme ?? 'classic-yellow',
          category: note.category ?? 'general',
          custom_background: note.customBackground ?? null,
          custom_text_color: note.customTextColor ?? null,
          custom_opacity: note.customOpacity ?? null,
          custom_border_radius: note.customBorderRadius ?? null,
          custom_shadow_intensity: note.customShadowIntensity ?? null,
          position_x: note.positionX ?? 40,
          position_y: note.positionY ?? 40,
          width: note.width ?? 292,
          height: note.height ?? 268,
          z_index: note.zIndex ?? 1,
          is_pinned: note.isPinned ? 1 : 0,
          created_at: note.createdAt || new Date().toISOString(),
          updated_at: note.updatedAt || new Date().toISOString(),
          reminder_at: note.reminderAt ?? null,
          reminder_notified_at: note.reminderNotifiedAt ?? null,
          deleted_at: note.deletedAt ?? null,
          expires_at: note.expiresAt ?? null,
        });
      }
    });

    tx(records);
    return records.length;
  }
}
