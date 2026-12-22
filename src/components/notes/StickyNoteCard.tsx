import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  Copy,
  Info,
  MoreHorizontal,
  Palette,
  Pin,
  Tag,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useMemoSpaceStore } from '../../stores/useMemoSpaceStore';
import { NOTE_CATEGORIES, type NoteCategory, type NoteRecord } from '../../types/memospace';
import { getShadowValue, getThemeDefinition, hexToRgba, isColorDark } from '../../utils/themes';
import { formatExactTimestamp, formatRelativeTimestamp, formatReminderLabel } from '../../utils/time';
import { ThemeCustomizerPopover } from '../theme/ThemeCustomizerPopover';
import { NoteDetailsModal } from './NoteDetailsModal';
import { ReminderPopover } from './ReminderPopover';

interface StickyNoteCardProps {
  note: NoteRecord;
  now: Date;
  mobileLayout?: boolean;
}

export function StickyNoteCard({ note, now, mobileLayout = false }: StickyNoteCardProps) {
  const selectedNoteId = useMemoSpaceStore((s) => s.selectedNoteId);
  const highlightedNoteId = useMemoSpaceStore((s) => s.highlightedNoteId);
  const animationsEnabled = useMemoSpaceStore((s) => s.settings.animationsEnabled);
  const patchNoteLocalAndSave = useMemoSpaceStore((s) => s.patchNoteLocalAndSave);
  const commitNoteUpdate = useMemoSpaceStore((s) => s.commitNoteUpdate);
  const bringToFront = useMemoSpaceStore((s) => s.bringToFront);
  const softDeleteNote = useMemoSpaceStore((s) => s.softDeleteNote);
  const duplicateNote = useMemoSpaceStore((s) => s.duplicateNote);

  const [hovered, setHovered] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [resizing, setResizing] = useState(false);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [resizeSize, setResizeSize] = useState<{ w: number; h: number } | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);
  const [themeOpen, setThemeOpen] = useState(false);
  const [reminderOpen, setReminderOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  const isSelected = selectedNoteId === note.id;
  const isHighlighted = highlightedNoteId === note.id;
  const theme = getThemeDefinition(note.theme);
  const effectiveBgRaw = note.customBackground ?? theme.background;
  const effectiveBg =
    note.customOpacity !== null && note.customOpacity < 1
      ? hexToRgba(effectiveBgRaw, note.customOpacity)
      : effectiveBgRaw;
  const effectiveText = note.customTextColor ?? theme.text;
  const effectiveDark = note.customBackground ? isColorDark(note.customBackground) : theme.isDark;
  const effectiveMuted = effectiveDark ? 'rgba(255,255,255,0.62)' : theme.mutedText;
  const effectiveRadius = note.customBorderRadius ?? 16;
  const effectiveShadow = getShadowValue(
    theme,
    note.customShadowIntensity,
    hovered || dragging || resizing
  );

  const x = dragPos ? dragPos.x : note.positionX;
  const y = dragPos ? dragPos.y : note.positionY;
  const width = resizeSize ? resizeSize.w : note.width;
  const height = resizeSize ? resizeSize.h : note.height;

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  // Smooth pointer-based drag
  const handleStartDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mobileLayout || e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('input') || target.closest('textarea')) return;

    e.preventDefault();
    bringToFront(note.id);
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = note.positionX;
    const origY = note.positionY;
    let moved = false;

    setDragging(true);

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) moved = true;
      const nextX = Math.max(8, Math.round(origX + dx));
      const nextY = Math.max(8, Math.round(origY + dy));
      setDragPos({ x: nextX, y: nextY });
    };

    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setDragging(false);
      setDragPos(null);
      if (moved) {
        const finalX = Math.max(8, Math.round(origX + (ev.clientX - startX)));
        const finalY = Math.max(8, Math.round(origY + (ev.clientY - startY)));
        void commitNoteUpdate({ id: note.id, positionX: finalX, positionY: finalY });
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Smooth pointer-based corner resize
  const handleStartResize = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    bringToFront(note.id);

    const startX = e.clientX;
    const startY = e.clientY;
    const origW = note.width;
    const origH = note.height;

    setResizing(true);

    const onMove = (ev: PointerEvent) => {
      const nextW = Math.max(220, Math.min(920, Math.round(origW + (ev.clientX - startX))));
      const nextH = Math.max(170, Math.min(920, Math.round(origH + (ev.clientY - startY))));
      setResizeSize({ w: nextW, h: nextH });
    };

    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setResizing(false);
      setResizeSize(null);
      const finalW = Math.max(220, Math.min(920, Math.round(origW + (ev.clientX - startX))));
      const finalH = Math.max(170, Math.min(920, Math.round(origH + (ev.clientY - startY))));
      void commitNoteUpdate({ id: note.id, width: finalW, height: finalH });
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const reminderIsOverdue =
    note.reminderAt !== null && new Date(note.reminderAt).getTime() <= now.getTime();
  const categoryLabel =
    note.category && note.category !== 'general'
      ? NOTE_CATEGORIES.find((c) => c.id === note.category)?.label
      : null;

  const iconButtonClass = `flex h-6 w-6 items-center justify-center rounded-md transition active:scale-90 ${
    effectiveDark ? 'hover:bg-white/12' : 'hover:bg-black/8'
  }`;

  return (
    <>
      <motion.article
        layout={false}
        initial={animationsEnabled ? { opacity: 0, scale: 0.92 } : { opacity: 1 }}
        animate={{
          opacity: 1,
          scale: dragging ? 1.02 : 1,
        }}
        exit={animationsEnabled ? { opacity: 0, scale: 0.88 } : { opacity: 0 }}
        transition={{
          opacity: { duration: 0.16 },
          scale: animationsEnabled
            ? { type: 'spring', stiffness: 420, damping: 30 }
            : { duration: 0 },
        }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onMouseDown={() => bringToFront(note.id)}
        data-note-id={note.id}
        style={{
          ...(mobileLayout
            ? {
                position: 'relative' as const,
                width: '100%',
                minHeight: '200px',
              }
            : {
                position: 'absolute' as const,
                left: x,
                top: y,
                width,
                height,
                zIndex: dragging || resizing ? 1500 : note.zIndex + (note.isPinned ? 50 : 0),
              }),
          background: effectiveBg,
          color: effectiveText,
          borderRadius: `${effectiveRadius}px`,
          border: `1px solid ${
            isHighlighted
              ? '#2563eb'
              : isSelected
              ? theme.accent
              : theme.border
          }`,
          boxShadow: isHighlighted
            ? `${effectiveShadow}, 0 0 0 3px rgba(37, 99, 235, 0.35)`
            : dragging
            ? `${effectiveShadow}, 0 22px 48px -12px rgba(0, 0, 0, 0.28)`
            : effectiveShadow,
          backdropFilter:
            theme.backdropBlur || (note.customOpacity !== null && note.customOpacity < 0.96)
              ? 'blur(14px)'
              : undefined,
          transition: dragging || resizing
            ? 'box-shadow 120ms ease, border-color 150ms ease'
            : 'background-color 260ms ease, color 220ms ease, border-color 180ms ease, box-shadow 200ms ease, border-radius 220ms ease',
        }}
        className="group flex flex-col overflow-hidden select-none"
      >
        {/* Header / Drag handle */}
        <div
          onPointerDown={handleStartDrag}
          style={{
            background: theme.headerBg,
            borderBottom: `1px solid ${theme.headerBorder}`,
          }}
          className={`flex h-9 shrink-0 items-center justify-between gap-1 px-2.5 ${
            mobileLayout ? '' : dragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          {/* Left: Pinned indicator & Category */}
          <div className="flex min-w-0 items-center gap-1.5 pl-1">
            {note.isPinned && (
              <motion.button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void commitNoteUpdate(
                    { id: note.id, isPinned: false },
                    { recordUndo: true }
                  );
                }}
                animate={
                  animationsEnabled
                    ? { rotate: -28, scale: 1.05 }
                    : undefined
                }
                transition={{ type: 'spring', stiffness: 450, damping: 24 }}
                className={`${iconButtonClass} opacity-100`}
                style={{ color: theme.accent }}
                title="Unpin note"
                aria-label="Unpin note"
              >
                <Pin className="h-3.5 w-3.5" fill="currentColor" />
              </motion.button>
            )}

            {categoryLabel && (
              <span
                className="truncate rounded-full px-1.5 py-0.5 text-[10px] font-medium"
                style={{
                  background: theme.accentSoft,
                  color: theme.accent,
                }}
              >
                {categoryLabel}
              </span>
            )}
          </div>

          {/* Right: Action icons revealed smoothly on hover/focus */}
          <div
            className={`flex items-center gap-0.5 transition-opacity duration-150 ${
              mobileLayout || hovered || isSelected || menuOpen
                ? 'opacity-100'
                : 'opacity-0 group-focus-within:opacity-100'
            }`}
          >
            {!note.isPinned && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void commitNoteUpdate(
                    { id: note.id, isPinned: true },
                    { recordUndo: true }
                  );
                }}
                className={iconButtonClass}
                style={{ color: effectiveMuted }}
                title="Pin note"
                aria-label="Pin note"
              >
                <Pin className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setThemeOpen(true);
              }}
              className={iconButtonClass}
              style={{ color: effectiveMuted }}
              title="Change theme & style"
              aria-label="Change theme"
            >
              <Palette className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setReminderOpen(true);
              }}
              className={iconButtonClass}
              style={{ color: note.reminderAt ? theme.accent : effectiveMuted }}
              title={note.reminderAt ? `Reminder: ${formatReminderLabel(note.reminderAt)}` : 'Set reminder'}
              aria-label="Set reminder"
            >
              <Bell className="h-3.5 w-3.5" fill={note.reminderAt ? 'currentColor' : 'none'} />
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void softDeleteNote(note.id);
              }}
              className={`${iconButtonClass} hover:!text-rose-500`}
              style={{ color: effectiveMuted }}
              title="Move to trash (24h recovery)"
              aria-label="Delete note"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>

            <div className="relative" ref={menuRef}>
              <button
                ref={menuButtonRef}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (!menuOpen && menuButtonRef.current) {
                    const rect = menuButtonRef.current.getBoundingClientRect();
                    const menuW = 192;
                    const left = Math.min(window.innerWidth - menuW - 8, Math.max(8, rect.right - menuW));
                    const top = Math.min(window.innerHeight - 230, rect.bottom + 6);
                    setMenuPos({ top, left });
                  }
                  setMenuOpen((v) => !v);
                }}
                className={iconButtonClass}
                style={{ color: effectiveMuted }}
                title="More actions"
                aria-label="More actions"
              >
                <MoreHorizontal className="h-3.5 w-3.5" />
              </button>

              <AnimatePresence>
                {menuOpen && menuPos && (
                  <motion.div
                    initial={{ opacity: 0, y: 4, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 2, scale: 0.96 }}
                    transition={{ duration: 0.12 }}
                    onClick={(e) => e.stopPropagation()}
                    className="fixed z-[2200] w-48 rounded-xl border border-[var(--ms-border-strong)] bg-[var(--ms-surface)] p-1.5 text-xs text-[var(--ms-text)] shadow-xl shadow-black/20 dark:shadow-black/55"
                    style={{
                      top: menuPos.top,
                      left: menuPos.left,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        void duplicateNote(note.id);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-black/5 dark:hover:bg-white/8"
                    >
                      <Copy className="h-3.5 w-3.5 text-[var(--ms-text-muted)]" />
                      Duplicate note
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setDetailsOpen(true);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-black/5 dark:hover:bg-white/8"
                    >
                      <Info className="h-3.5 w-3.5 text-[var(--ms-text-muted)]" />
                      Note details
                    </button>
                    <div className="my-1 border-t border-[var(--ms-border)]" />
                    <div className="flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--ms-text-muted)]">
                      <Tag className="h-3 w-3" />
                      Category
                    </div>
                    <div className="grid grid-cols-2 gap-0.5 px-1">
                      {NOTE_CATEGORIES.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            setMenuOpen(false);
                            void commitNoteUpdate(
                              { id: note.id, category: cat.id as NoteCategory },
                              { recordUndo: true }
                            );
                          }}
                          className={`rounded-md px-2 py-1 text-left text-[11px] transition ${
                            note.category === cat.id
                              ? 'bg-[var(--ms-primary)] font-semibold text-[var(--ms-primary-text)]'
                              : 'hover:bg-black/5 dark:hover:bg-white/8'
                          }`}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Editable Title */}
        <input
          type="text"
          value={note.title}
          placeholder="Untitled note"
          onChange={(e) => patchNoteLocalAndSave({ id: note.id, title: e.target.value })}
          onBlur={() => void commitNoteUpdate({ id: note.id, title: note.title })}
          onFocus={() => bringToFront(note.id)}
          style={{ color: effectiveText }}
          className="w-full shrink-0 bg-transparent px-3.5 pt-2.5 pb-1 text-[14.5px] font-semibold leading-snug tracking-[-0.015em] placeholder:opacity-45 focus:outline-none select-text"
        />

        {/* Editable Scrollable Content */}
        <textarea
          value={note.content}
          placeholder="Write anything…"
          onChange={(e) => patchNoteLocalAndSave({ id: note.id, content: e.target.value })}
          onBlur={() => void commitNoteUpdate({ id: note.id, content: note.content })}
          onFocus={() => bringToFront(note.id)}
          style={{ color: effectiveText }}
          className={`min-h-0 flex-1 resize-none overflow-y-auto bg-transparent px-3.5 py-1 text-[13px] leading-[1.58] placeholder:opacity-40 focus:outline-none select-text note-scroll ${
            effectiveDark ? 'note-scroll-dark' : ''
          }`}
        />

        {/* Footer metadata */}
        <div
          className="flex h-7 shrink-0 items-center justify-between gap-2 px-3.5 pb-1 text-[10.5px]"
          style={{ color: effectiveMuted }}
        >
          <span
            className="truncate"
            title={`Updated: ${formatExactTimestamp(note.updatedAt)}\nCreated: ${formatExactTimestamp(note.createdAt)}`}
          >
            {formatRelativeTimestamp(note.updatedAt, now)}
          </span>

          {note.reminderAt && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setReminderOpen(true);
              }}
              className="flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium transition hover:opacity-80"
              style={{
                background: reminderIsOverdue
                  ? 'rgba(225, 29, 72, 0.16)'
                  : theme.accentSoft,
                color: reminderIsOverdue ? '#e11d48' : theme.accent,
              }}
              title={formatExactTimestamp(note.reminderAt)}
            >
              <Bell className="h-2.5 w-2.5" />
              <span className="truncate max-w-[115px]">{formatReminderLabel(note.reminderAt, now)}</span>
            </button>
          )}
        </div>

        {/* Bottom-right corner resize handle (desktop canvas only) */}
        {!mobileLayout && (
          <div
            onPointerDown={handleStartResize}
            className="absolute bottom-0 right-0 flex h-5 w-5 cursor-nwse-resize items-end justify-end p-1 opacity-0 transition-opacity group-hover:opacity-65 hover:!opacity-100"
            title="Drag to resize"
            aria-label="Resize note"
          >
            <svg width="9" height="9" viewBox="0 0 9 9" fill="none" style={{ color: effectiveMuted }}>
              <path d="M8 1L1 8M8 4.5L4.5 8M8 8L8 8" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
            </svg>
          </div>
        )}
      </motion.article>

      {/* Portaled-feeling fixed modals/popovers */}
      <AnimatePresence>
        {themeOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setThemeOpen(false)}
              className="fixed inset-0 z-[1990] bg-black/25 backdrop-blur-[1px]"
            />
            <ThemeCustomizerPopover
              note={note}
              onApply={(patch) => {
                void commitNoteUpdate({ id: note.id, ...patch }, { recordUndo: true });
              }}
              onClose={() => setThemeOpen(false)}
            />
          </>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {reminderOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setReminderOpen(false)}
              className="fixed inset-0 z-[1990] bg-black/25 backdrop-blur-[1px]"
            />
            <ReminderPopover
              note={note}
              onSetReminder={(iso) => {
                void commitNoteUpdate({ id: note.id, reminderAt: iso });
              }}
              onClose={() => setReminderOpen(false)}
            />
          </>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {detailsOpen && (
          <NoteDetailsModal note={note} onClose={() => setDetailsOpen(false)} />
        )}
      </AnimatePresence>
    </>
  );
}
