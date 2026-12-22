import { AnimatePresence, motion } from 'framer-motion';
import { Plus, StickyNote } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useMemoSpaceStore } from '../../stores/useMemoSpaceStore';
import type { NoteRecord } from '../../types/memospace';
import { useNow } from '../layout/DesktopClock';
import { StickyNoteCard } from './StickyNoteCard';

interface WorkspaceCanvasProps {
  notes: NoteRecord[];
  totalActiveCount: number;
  hasActiveFilter: boolean;
}

export function WorkspaceCanvas({ notes, totalActiveCount, hasActiveFilter }: WorkspaceCanvasProps) {
  const createNote = useMemoSpaceStore((s) => s.createNote);
  const setSelectedNoteId = useMemoSpaceStore((s) => s.setSelectedNoteId);
  const setSearchQuery = useMemoSpaceStore((s) => s.setSearchQuery);
  const setFilterMode = useMemoSpaceStore((s) => s.setFilterMode);
  const setCategoryFilter = useMemoSpaceStore((s) => s.setCategoryFilter);
  const setThemeFilter = useMemoSpaceStore((s) => s.setThemeFilter);
  const now = useNow(20_000);
  const [isMobileLayout, setIsMobileLayout] = useState(
    () => typeof window !== 'undefined' && window.innerWidth <= 768
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 768px)');
    const update = () => setIsMobileLayout(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // Compute scrollable canvas bounds so dragged/resized notes are never clipped
  const canvasBounds = useMemo(() => {
    let maxRight = 0;
    let maxBottom = 0;
    for (const n of notes) {
      maxRight = Math.max(maxRight, n.positionX + n.width + 120);
      maxBottom = Math.max(maxBottom, n.positionY + n.height + 120);
    }
    return {
      minWidth: Math.max(maxRight, 960),
      minHeight: Math.max(maxBottom, 640),
    };
  }, [notes]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
      setSelectedNoteId(null);
    }
  };

  return (
    <main className="workspace-canvas relative flex-1 overflow-auto">
      {notes.length === 0 ? (
        <div className="flex h-full w-full items-center justify-center p-8">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="flex max-w-sm flex-col items-center rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-surface)]/85 px-8 py-9 text-center shadow-sm backdrop-blur-md"
          >
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--ms-border)] bg-[var(--ms-surface-subtle)] text-[var(--ms-text)]">
              <StickyNote className="h-5 w-5" />
            </div>
            {totalActiveCount === 0 ? (
              <>
                <h2 className="text-base font-semibold text-[var(--ms-text)]">
                  Your local note space is ready
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--ms-text-muted)]">
                  Every note is saved privately in SQLite on this computer. No account, no cloud, no internet required.
                </p>
                <button
                  type="button"
                  onClick={() => void createNote()}
                  className="btn-primary mt-5 flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition active:scale-[0.97]"
                >
                  <Plus className="h-4 w-4" />
                  Create your first sticky note
                </button>
              </>
            ) : (
              <>
                <h2 className="text-base font-semibold text-[var(--ms-text)]">
                  No matching notes
                </h2>
                <p className="mt-1.5 text-xs text-[var(--ms-text-muted)]">
                  Try adjusting your search query or active filters.
                </p>
                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setFilterMode('all');
                      setCategoryFilter('all');
                      setThemeFilter('all');
                    }}
                    className="mt-4 rounded-lg border border-[var(--ms-border-strong)] px-3.5 py-1.5 text-xs font-medium text-[var(--ms-text)] transition hover:bg-black/5 dark:hover:bg-white/8"
                  >
                    Clear all filters
                  </button>
                )}
              </>
            )}
          </motion.div>
        </div>
      ) : isMobileLayout ? (
        <div
          onClick={handleCanvasClick}
          className="grid min-h-full grid-cols-1 gap-3.5 p-3.5 pb-20 sm:grid-cols-2"
        >
          <AnimatePresence>
            {notes.map((note) => (
              <StickyNoteCard key={note.id} note={note} now={now} mobileLayout />
            ))}
          </AnimatePresence>
        </div>
      ) : (
        <div
          onClick={handleCanvasClick}
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            minWidth: canvasBounds.minWidth,
            minHeight: canvasBounds.minHeight,
          }}
        >
          <AnimatePresence>
            {notes.map((note) => (
              <StickyNoteCard key={note.id} note={note} now={now} />
            ))}
          </AnimatePresence>
        </div>
      )}
    </main>
  );
}
