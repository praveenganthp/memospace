import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Clock, RotateCcw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useMemoSpaceStore } from '../../stores/useMemoSpaceStore';
import { getThemeDefinition } from '../../utils/themes';
import {
  formatExactTimestamp,
  formatRelativeTimestamp,
  formatRemainingRecovery,
} from '../../utils/time';
import { useNow } from '../layout/DesktopClock';

export function TrashView() {
  const trashedNotes = useMemoSpaceStore((s) => s.trashedNotes);
  const restoreNote = useMemoSpaceStore((s) => s.restoreNote);
  const permanentDeleteNote = useMemoSpaceStore((s) => s.permanentDeleteNote);
  const emptyTrash = useMemoSpaceStore((s) => s.emptyTrash);
  const setActiveView = useMemoSpaceStore((s) => s.setActiveView);
  const animationsEnabled = useMemoSpaceStore((s) => s.settings.animationsEnabled);
  const now = useNow(30_000);

  const [confirmEmpty, setConfirmEmpty] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  return (
    <motion.main
      initial={animationsEnabled ? { opacity: 0, y: 10 } : { opacity: 0 }}
      animate={animationsEnabled ? { opacity: 1, y: 0 } : { opacity: 1 }}
      exit={animationsEnabled ? { opacity: 0, y: 8 } : { opacity: 0 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      className="workspace-canvas flex-1 overflow-y-auto p-6"
    >
      <div className="mx-auto max-w-4xl">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <button
              type="button"
              onClick={() => setActiveView('board')}
              className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[var(--ms-text-muted)] transition hover:text-[var(--ms-text)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to workspace
            </button>
            <h1 className="text-xl font-semibold tracking-tight text-[var(--ms-text)]">
              Recently Deleted
            </h1>
            <p className="mt-0.5 text-xs text-[var(--ms-text-muted)]">
              Deleted notes remain recoverable for 24 hours before permanent automatic cleanup.
            </p>
          </div>

          {trashedNotes.length > 0 && (
            <div className="flex items-center gap-2">
              {confirmEmpty ? (
                <>
                  <span className="text-xs font-medium text-rose-600 dark:text-rose-400">
                    Permanently delete all {trashedNotes.length}?
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmEmpty(false);
                      void emptyTrash();
                    }}
                    className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-500"
                  >
                    Yes, Empty Trash
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmEmpty(false)}
                    className="rounded-lg border border-[var(--ms-border-strong)] px-3 py-1.5 text-xs font-medium text-[var(--ms-text)]"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmEmpty(true)}
                  className="flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Empty Trash
                </button>
              )}
            </div>
          )}
        </div>

        {trashedNotes.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--ms-border-strong)] bg-[var(--ms-surface)]/70 py-16 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-500/10 text-[var(--ms-text-muted)]">
              <Trash2 className="h-6 w-6" />
            </div>
            <h2 className="text-sm font-semibold text-[var(--ms-text)]">Trash is empty</h2>
            <p className="mt-1 text-xs text-[var(--ms-text-muted)]">
              Notes you delete will appear here for 24 hours so you can easily recover them.
            </p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <AnimatePresence mode="popLayout">
              {trashedNotes.map((note) => {
                const theme = getThemeDefinition(note.theme);
                const confirming = confirmDeleteId === note.id;
                const deletedLabel = note.deletedAt
                  ? `Deleted ${formatRelativeTimestamp(note.deletedAt, now)}`
                  : 'Deleted recently';
                const remainingLabel = note.expiresAt
                  ? formatRemainingRecovery(note.expiresAt, now)
                  : '24 hours remaining';

                return (
                  <motion.div
                    key={note.id}
                    layout
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.94 }}
                    transition={{ duration: 0.16 }}
                    className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--ms-border-strong)] bg-[var(--ms-surface)] shadow-sm"
                  >
                    <div>
                      <div
                        className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-[var(--ms-border)]"
                        style={{ background: theme.headerBg }}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/15"
                            style={{ background: note.customBackground ?? theme.swatch }}
                          />
                          <h3 className="truncate text-xs font-semibold text-[var(--ms-text)]">
                            {note.title || 'Untitled note'}
                          </h3>
                        </div>
                      </div>
                      <div className="px-3.5 py-3">
                        <p className="line-clamp-4 min-h-[60px] whitespace-pre-wrap text-xs leading-relaxed text-[var(--ms-text-muted)]">
                          {note.content || 'Empty note'}
                        </p>

                        <div className="mt-3 space-y-1 text-[11px] text-[var(--ms-text-muted)]">
                          <div title={note.deletedAt ? formatExactTimestamp(note.deletedAt) : undefined}>
                            {deletedLabel}
                          </div>
                          <div className="flex items-center gap-1 font-medium text-amber-600 dark:text-amber-400">
                            <Clock className="h-3 w-3" />
                            <span>{remainingLabel}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-[var(--ms-border)] bg-black/[0.02] px-3 py-2 dark:bg-white/[0.02]">
                      <button
                        type="button"
                        onClick={() => void restoreNote(note.id)}
                        className="btn-primary flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition active:scale-[0.97]"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Restore
                      </button>

                      {confirming ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteId(null);
                              void permanentDeleteNote(note.id);
                            }}
                            className="rounded-md bg-rose-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-rose-500"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-md px-1.5 py-1 text-[10px] text-[var(--ms-text-muted)] hover:bg-black/5 dark:hover:bg-white/10"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(note.id)}
                          className="rounded-lg px-2 py-1.5 text-[11px] font-medium text-rose-600 transition hover:bg-rose-500/10 dark:text-rose-400"
                        >
                          Delete Forever
                        </button>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>
    </motion.main>
  );
}
