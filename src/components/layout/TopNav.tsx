import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Loader2,
  Maximize2,
  Minus,
  Palette,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useMemoSpaceStore } from '../../stores/useMemoSpaceStore';
import { NOTE_THEMES } from '../../utils/themes';
import { MemoSpaceLogo } from '../common/MemoSpaceLogo';
import { DesktopClock } from './DesktopClock';

interface TopNavProps {
  searchInputRef: React.RefObject<HTMLInputElement | null>;
}

export function TopNav({ searchInputRef }: TopNavProps) {
  const activeView = useMemoSpaceStore((s) => s.activeView);
  const setActiveView = useMemoSpaceStore((s) => s.setActiveView);
  const trashedCount = useMemoSpaceStore((s) => s.trashedNotes.length);
  const isSearchOpen = useMemoSpaceStore((s) => s.isSearchOpen);
  const setSearchOpen = useMemoSpaceStore((s) => s.setSearchOpen);
  const searchQuery = useMemoSpaceStore((s) => s.searchQuery);
  const setSearchQuery = useMemoSpaceStore((s) => s.setSearchQuery);
  const saveStatus = useMemoSpaceStore((s) => s.saveStatus);
  const saveErrorMessage = useMemoSpaceStore((s) => s.saveErrorMessage);
  const createNote = useMemoSpaceStore((s) => s.createNote);
  const setSettingsOpen = useMemoSpaceStore((s) => s.setSettingsOpen);
  const isMaximized = useMemoSpaceStore((s) => s.isMaximized);
  const defaultNoteTheme = useMemoSpaceStore((s) => s.settings.defaultNoteTheme);
  const autoRotateNoteTheme = useMemoSpaceStore((s) => s.settings.autoRotateNoteTheme);
  const updateSettings = useMemoSpaceStore((s) => s.updateSettings);
  const animationsEnabled = useMemoSpaceStore((s) => s.settings.animationsEnabled);
  const syncStatus = useMemoSpaceStore((s) => s.syncStatus);
  const storagePlatform = useMemoSpaceStore((s) => s.storageInfo?.platform);
  const isWebMode = storagePlatform === 'web';

  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const themeMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isSearchOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 40);
    }
  }, [isSearchOpen, searchInputRef]);

  useEffect(() => {
    if (!themeMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (themeMenuRef.current && !themeMenuRef.current.contains(e.target as Node)) {
        setThemeMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [themeMenuOpen]);

  const handleDoubleClickHeader = () => {
    void window.memoSpace.system.toggleMaximizeWindow();
  };

  return (
    <header
      onDoubleClick={handleDoubleClickHeader}
      className="titlebar-drag relative z-50 flex h-[54px] shrink-0 items-center justify-between gap-2 border-b border-[var(--ms-border)] bg-[var(--ms-surface-elevated)] px-3 backdrop-blur-xl"
    >
      {/* Left: Brand + Clock */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2 select-none">
          <MemoSpaceLogo size={26} />
          <span className="text-[15px] font-semibold tracking-tight text-[var(--ms-text)]">
            MemoSpace
          </span>
        </div>

        <DesktopClock />

        {/* Save status indicator */}
        <div
          className="titlebar-no-drag hidden items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium sm:flex"
          title={saveErrorMessage ?? 'All notes saved locally in SQLite'}
        >
          {saveStatus === 'saving' && (
            <>
              <Loader2 className="h-3 w-3 animate-spin text-amber-500" />
              <span className="text-amber-600 dark:text-amber-400">Saving…</span>
            </>
          )}
          {saveStatus === 'saved' && (
            <>
              <Check className="h-3 w-3 text-emerald-500" />
              <span className="text-slate-500 dark:text-zinc-400">Saved</span>
            </>
          )}
          {saveStatus === 'error' && (
            <>
              <AlertTriangle className="h-3 w-3 text-rose-500" />
              <span className="text-rose-600 dark:text-rose-400">Save failed</span>
            </>
          )}
        </div>
      </div>

      {/* Right: Search + Actions + Window Controls */}
      <div className="titlebar-no-drag flex items-center gap-1.5">
        {/* Animated expandable search */}
        <div className="relative flex items-center">
          <AnimatePresence initial={false}>
            {isSearchOpen && (
              <motion.div
                initial={animationsEnabled ? { width: 0, opacity: 0 } : { opacity: 0 }}
                animate={animationsEnabled ? { width: 220, opacity: 1 } : { width: 220, opacity: 1 }}
                exit={animationsEnabled ? { width: 0, opacity: 0 } : { opacity: 0 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div className="relative mr-1 flex items-center">
                  <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[var(--ms-text-muted)]" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search notes… (Esc)"
                    className="h-8 w-full rounded-lg border border-[var(--ms-border-strong)] bg-[var(--ms-surface)] pl-8 pr-7 text-xs text-[var(--ms-text)] placeholder:text-[var(--ms-text-muted)] focus:border-[var(--ms-accent)]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2 rounded p-0.5 text-[var(--ms-text-muted)] hover:text-[var(--ms-text)]"
                      aria-label="Clear search"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <button
            type="button"
            onClick={() => setSearchOpen(!isSearchOpen)}
            className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
              isSearchOpen
                ? 'bg-[var(--ms-surface-subtle)] text-[var(--ms-text)] border border-[var(--ms-border)]'
                : 'text-[var(--ms-text-muted)] hover:bg-black/5 hover:text-[var(--ms-text)] dark:hover:bg-white/8'
            }`}
            title="Search notes (Ctrl+F)"
            aria-label="Search notes"
          >
            <Search className="h-4 w-4" />
          </button>
        </div>

        {/* Default theme selector */}
        <div className="relative" ref={themeMenuRef}>
          <button
            type="button"
            onClick={() => setThemeMenuOpen((o) => !o)}
            className={`flex h-8 w-8 items-center justify-center rounded-lg transition ${
              themeMenuOpen
                ? 'bg-[var(--ms-surface-subtle)] text-[var(--ms-text)] border border-[var(--ms-border)]'
                : 'text-[var(--ms-text-muted)] hover:bg-black/5 hover:text-[var(--ms-text)] dark:hover:bg-white/8'
            }`}
            title="Default theme for new notes"
            aria-label="Theme selector"
          >
            <Palette className="h-4 w-4" />
          </button>

          <AnimatePresence>
            {themeMenuOpen && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.97 }}
                transition={{ duration: 0.14 }}
                className="absolute right-0 top-10 z-[100] w-60 rounded-xl border border-[var(--ms-border-strong)] bg-[var(--ms-surface)] p-3 shadow-xl shadow-black/15 dark:shadow-black/50"
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ms-text-muted)]">
                    New Note Color
                  </span>
                </div>
                <label className="mb-2.5 flex cursor-pointer items-center justify-between rounded-lg border border-[var(--ms-border)] bg-[var(--ms-surface-subtle)] px-2.5 py-1.5 text-[11px]">
                  <span className="font-medium text-[var(--ms-text)]">Auto-rotate colors</span>
                  <input
                    type="checkbox"
                    checked={autoRotateNoteTheme}
                    onChange={(e) => void updateSettings({ autoRotateNoteTheme: e.target.checked })}
                    className="h-3.5 w-3.5 rounded"
                  />
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {NOTE_THEMES.map((theme) => {
                    const selected = !autoRotateNoteTheme && defaultNoteTheme === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => {
                          void updateSettings({
                            defaultNoteTheme: theme.id,
                            autoRotateNoteTheme: false,
                          });
                          setThemeMenuOpen(false);
                        }}
                        title={theme.name}
                        className={`group flex flex-col items-center gap-1 rounded-lg p-1.5 transition hover:bg-black/5 dark:hover:bg-white/5 ${
                          selected ? 'ring-2 ring-[var(--ms-accent)]' : ''
                        }`}
                      >
                        <span
                          className="h-6 w-6 rounded-full border border-black/15 shadow-sm"
                          style={{ background: theme.swatch }}
                        />
                      </button>
                    );
                  })}
                </div>
                <div className="mt-2.5 border-t border-[var(--ms-border)] pt-2 text-[11px] text-[var(--ms-text-muted)]">
                  {autoRotateNoteTheme
                    ? 'Each new note opens in a fresh color.'
                    : 'Fixed default for new notes.'}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Trash view button */}
        <button
          type="button"
          onClick={() => setActiveView(activeView === 'trash' ? 'board' : 'trash')}
          className={`relative flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium transition ${
            activeView === 'trash'
              ? 'bg-rose-500/12 text-rose-600 dark:text-rose-400'
              : 'text-[var(--ms-text-muted)] hover:bg-black/5 hover:text-[var(--ms-text)] dark:hover:bg-white/8'
          }`}
          title="Recently Deleted (Ctrl+Shift+T)"
          aria-label="Recently Deleted"
        >
          {activeView === 'trash' ? (
            <>
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Notes</span>
            </>
          ) : (
            <>
              <Trash2 className="h-4 w-4" />
              {trashedCount > 0 && (
                <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                  {trashedCount}
                </span>
              )}
            </>
          )}
        </button>

        {/* Sync button */}
        <button
          type="button"
          onClick={() => {
            if (syncStatus?.enabled && syncStatus.hasPassphrase) {
              void window.memoSpace.sync.syncNow();
            } else {
              setSettingsOpen(true, 'sync');
            }
          }}
          className="relative flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ms-text-muted)] transition hover:bg-black/5 hover:text-[var(--ms-text)] dark:hover:bg-white/8"
          title={
            syncStatus?.state === 'synced'
              ? `Synced${syncStatus.lastSyncedAt ? ` (${new Date(syncStatus.lastSyncedAt).toLocaleTimeString()})` : ''}`
              : syncStatus?.state === 'error'
              ? `Sync error: ${syncStatus.lastError ?? 'Check Settings → Sync'}`
              : syncStatus?.enabled
              ? 'Sync now'
              : 'Optional Netlify Sync (off)'
          }
          aria-label="Sync notes"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${syncStatus?.state === 'syncing' ? 'animate-spin' : ''}`}
          />
          {syncStatus?.state === 'synced' && (
            <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-emerald-500" />
          )}
          {syncStatus?.state === 'error' && (
            <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-rose-500" />
          )}
        </button>

        {/* Settings button */}
        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ms-text-muted)] transition hover:bg-black/5 hover:text-[var(--ms-text)] dark:hover:bg-white/8"
          title="Settings (Ctrl+,)"
          aria-label="Settings"
        >
          <Settings className="h-4 w-4" />
        </button>

        {/* Create new note */}
        <button
          type="button"
          onClick={() => void createNote()}
          className="btn-primary ml-1 flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition active:scale-[0.97]"
          title="New Sticky Note (Ctrl+N)"
        >
          <Plus className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">New Note</span>
        </button>

        {/* Window Controls (Desktop only) */}
        {!isWebMode && (
          <>
            <div className="mx-1.5 h-5 w-px bg-[var(--ms-border-strong)]" />

            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => void window.memoSpace.system.minimizeWindow()}
                className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--ms-text-muted)] transition hover:bg-black/8 hover:text-[var(--ms-text)] dark:hover:bg-white/10"
                title="Minimize"
                aria-label="Minimize window"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void window.memoSpace.system.toggleMaximizeWindow()}
                className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--ms-text-muted)] transition hover:bg-black/8 hover:text-[var(--ms-text)] dark:hover:bg-white/10"
                title={isMaximized ? 'Restore' : 'Maximize'}
                aria-label={isMaximized ? 'Restore window' : 'Maximize window'}
              >
                {isMaximized ? (
                  <Square className="h-3 w-3" />
                ) : (
                  <Maximize2 className="h-3 w-3" />
                )}
              </button>
              <button
                type="button"
                onClick={() => void window.memoSpace.system.closeWindow()}
                className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--ms-text-muted)] transition hover:bg-rose-500 hover:text-white"
                title="Close"
                aria-label="Close window"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </>
        )}
      </div>
    </header>
  );
}
