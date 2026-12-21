import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import type { NoteRecord } from '../../types/memospace';
import { NOTE_CATEGORIES } from '../../types/memospace';
import { getThemeDefinition } from '../../utils/themes';
import { formatExactTimestamp } from '../../utils/time';

export function NoteDetailsModal({ note, onClose }: { note: NoteRecord; onClose: () => void }) {
  const theme = getThemeDefinition(note.theme);
  const categoryLabel = NOTE_CATEGORIES.find((c) => c.id === note.category)?.label ?? 'General';
  const words = note.content.trim() ? note.content.trim().split(/\s+/).length : 0;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[2100] flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 4 }}
        transition={{ duration: 0.14 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl border border-[var(--ms-border-strong)] bg-[var(--ms-surface)] p-5 text-[var(--ms-text)] shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-semibold">Note Details</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-[var(--ms-text-muted)] hover:bg-black/5 dark:hover:bg-white/10"
            aria-label="Close note details"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <dl className="space-y-2.5 text-xs">
          <div className="flex justify-between gap-4">
            <dt className="text-[var(--ms-text-muted)]">Title</dt>
            <dd className="truncate font-medium">{note.title || 'Untitled note'}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-[var(--ms-text-muted)]">Theme</dt>
            <dd className="flex items-center gap-1.5 font-medium">
              <span
                className="inline-block h-3 w-3 rounded-full border border-black/15"
                style={{ background: note.customBackground ?? theme.swatch }}
              />
              {theme.name}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-[var(--ms-text-muted)]">Category</dt>
            <dd className="font-medium">{categoryLabel}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-[var(--ms-text-muted)]">Size</dt>
            <dd className="tabular-nums font-medium">
              {Math.round(note.width)} × {Math.round(note.height)} px
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-[var(--ms-text-muted)]">Position</dt>
            <dd className="tabular-nums font-medium">
              X: {Math.round(note.positionX)}, Y: {Math.round(note.positionY)}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-[var(--ms-text-muted)]">Length</dt>
            <dd className="tabular-nums font-medium">
              {words} word{words === 1 ? '' : 's'} · {note.content.length} chars
            </dd>
          </div>
          <div className="border-t border-[var(--ms-border)] pt-2.5">
            <dt className="text-[11px] text-[var(--ms-text-muted)]">Created</dt>
            <dd className="mt-0.5 font-medium">{formatExactTimestamp(note.createdAt)}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-[var(--ms-text-muted)]">Last Updated</dt>
            <dd className="mt-0.5 font-medium">{formatExactTimestamp(note.updatedAt)}</dd>
          </div>
          {note.reminderAt && (
            <div>
              <dt className="text-[11px] text-[var(--ms-text-muted)]">Reminder</dt>
              <dd className="mt-0.5 font-medium text-[var(--ms-accent)]">
                {formatExactTimestamp(note.reminderAt)}
                {note.reminderNotifiedAt ? ' (Notified)' : ''}
              </dd>
            </div>
          )}
        </dl>
      </motion.div>
    </motion.div>
  );
}
