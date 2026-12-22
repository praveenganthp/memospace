import { AnimatePresence, MotionConfig } from 'framer-motion';
import { useEffect, useMemo, useRef } from 'react';
import { ToastContainer } from './components/common/ToastContainer';
import { TopNav } from './components/layout/TopNav';
import { WorkspaceCanvas } from './components/notes/WorkspaceCanvas';
import { FilterBar } from './components/search/FilterBar';
import { SettingsModal } from './components/settings/SettingsModal';
import { TrashView } from './components/trash/TrashView';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useThemeEffect } from './hooks/useThemeEffect';
import { useMemoSpaceStore } from './stores/useMemoSpaceStore';

export default function App() {
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const initialize = useMemoSpaceStore((s) => s.initialize);
  const notes = useMemoSpaceStore((s) => s.notes);
  const activeView = useMemoSpaceStore((s) => s.activeView);
  const isSettingsOpen = useMemoSpaceStore((s) => s.isSettingsOpen);
  const isLoading = useMemoSpaceStore((s) => s.isLoading);
  const searchQuery = useMemoSpaceStore((s) => s.searchQuery);
  const filterMode = useMemoSpaceStore((s) => s.filterMode);
  const categoryFilter = useMemoSpaceStore((s) => s.categoryFilter);
  const themeFilter = useMemoSpaceStore((s) => s.themeFilter);
  const reducedMotion = useMemoSpaceStore((s) => s.settings.reducedMotion);
  const animationsEnabled = useMemoSpaceStore((s) => s.settings.animationsEnabled);
  const storagePlatform = useMemoSpaceStore((s) => s.storageInfo?.platform);
  const syncStatus = useMemoSpaceStore((s) => s.syncStatus);
  const setSettingsOpen = useMemoSpaceStore((s) => s.setSettingsOpen);

  useThemeEffect();
  useKeyboardShortcuts(searchInputRef);

  // Boot & wire Electron IPC events
  useEffect(() => {
    void initialize();

    const unsubTray = window.memoSpace.system.onTrayAction((action) => {
      const store = useMemoSpaceStore.getState();
      if (action === 'new-note') {
        void store.createNote();
      } else if (action === 'open-settings') {
        store.setSettingsOpen(true);
      }
    });

    const unsubReminder = window.memoSpace.system.onReminderTriggered((note) => {
      const store = useMemoSpaceStore.getState();
      void store.refreshNotes();
      store.addToast({
        message: `Reminder: ${note.title || 'Untitled note'}`,
        tone: 'info',
        actionLabel: 'View',
        onAction: () => {
          store.highlightNote(note.id);
        },
      });
    });

    const unsubTrash = window.memoSpace.system.onTrashCleaned((result) => {
      if (result.removedCount > 0) {
        void useMemoSpaceStore.getState().refreshNotes();
      }
    });

    const unsubMax = window.memoSpace.system.onMaximizeChanged((isMax) => {
      useMemoSpaceStore.getState().setIsMaximized(isMax);
    });

    const unsubSync = window.memoSpace.sync.onSyncUpdated((status) => {
      const store = useMemoSpaceStore.getState();
      const prevSyncedAt = store.syncStatus?.lastSyncedAt;
      store.setSyncStatus(status);
      if (status.state === 'synced' && status.lastSyncedAt !== prevSyncedAt && status.lastMergedCount > 0) {
        void store.refreshNotes();
      }
    });

    const unsubFlush = window.memoSpace.system.onFlushBeforeQuit(() => {
      void useMemoSpaceStore
        .getState()
        .flushAllPendingSaves()
        .finally(() => {
          window.memoSpace.system.confirmFlushComplete();
        });
    });

    const onWindowBlur = () => {
      void useMemoSpaceStore.getState().flushAllPendingSaves();
    };
    window.addEventListener('blur', onWindowBlur);

    return () => {
      unsubTray();
      unsubReminder();
      unsubTrash();
      unsubMax();
      unsubSync();
      unsubFlush();
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [initialize]);

  // Filter & order active notes without ever altering stored positions
  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = notes;

    if (q) {
      list = list.filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q)
      );
    }

    if (categoryFilter !== 'all') {
      list = list.filter((n) => n.category === categoryFilter);
    }

    if (themeFilter !== 'all') {
      list = list.filter((n) => n.theme === themeFilter);
    }

    if (filterMode === 'pinned') {
      list = list.filter((n) => n.isPinned);
    } else if (filterMode === 'reminders') {
      list = list.filter((n) => Boolean(n.reminderAt));
    } else if (filterMode === 'recent') {
      const cutoff = Date.now() - 24 * 60 * 60 * 1000;
      list = [...list]
        .filter((n) => new Date(n.updatedAt).getTime() >= cutoff)
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    } else if (filterMode === 'created') {
      const cutoff = Date.now() - 24 * 60 * 60 * 1000;
      list = [...list]
        .filter((n) => new Date(n.createdAt).getTime() >= cutoff)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }

    return list;
  }, [notes, searchQuery, filterMode, categoryFilter, themeFilter]);

  const hasActiveFilter =
    Boolean(searchQuery.trim()) ||
    filterMode !== 'all' ||
    categoryFilter !== 'all' ||
    themeFilter !== 'all';

  const motionMode =
    !animationsEnabled || reducedMotion === 'on'
      ? 'always'
      : reducedMotion === 'off'
      ? 'never'
      : 'user';

  return (
    <MotionConfig reducedMotion={motionMode}>
      <div className="flex h-full w-full flex-col overflow-hidden bg-[var(--ms-bg)] text-[var(--ms-text)]">
        <TopNav searchInputRef={searchInputRef} />

        {storagePlatform === 'web' && syncStatus && !syncStatus.hasPassphrase && (
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--ms-border)] bg-[var(--ms-surface-subtle)] px-3.5 py-2 text-xs">
            <span className="text-[var(--ms-text-muted)]">
              Enter your sync passphrase to load and sync notes with your laptop.
            </span>
            <button
              type="button"
              onClick={() => setSettingsOpen(true, 'sync')}
              className="btn-primary shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold"
            >
              Connect Sync
            </button>
          </div>
        )}

        {activeView === 'board' && (
          <FilterBar totalShown={filteredNotes.length} totalActive={notes.length} />
        )}

        <AnimatePresence mode="wait">
          {isLoading ? (
            <div
              key="loading"
              className="workspace-canvas flex flex-1 items-center justify-center text-xs text-[var(--ms-text-muted)]"
            >
              Loading your local workspace…
            </div>
          ) : activeView === 'trash' ? (
            <TrashView key="trash" />
          ) : (
            <WorkspaceCanvas
              key="board"
              notes={filteredNotes}
              totalActiveCount={notes.length}
              hasActiveFilter={hasActiveFilter}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>{isSettingsOpen && <SettingsModal />}</AnimatePresence>

        <ToastContainer />
      </div>
    </MotionConfig>
  );
}
