import { useEffect } from 'react';
import { useMemoSpaceStore } from '../stores/useMemoSpaceStore';

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
}

export function useKeyboardShortcuts(searchInputRef: React.RefObject<HTMLInputElement | null>) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const store = useMemoSpaceStore.getState();
      const ctrl = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      const editing = isEditableElement(e.target);

      // Escape: close settings modal or exit search
      if (key === 'escape') {
        if (store.isSettingsOpen) {
          e.preventDefault();
          store.setSettingsOpen(false);
          return;
        }
        if (store.isSearchOpen) {
          e.preventDefault();
          store.setSearchOpen(false);
          return;
        }
        if (store.activeView === 'trash') {
          e.preventDefault();
          store.setActiveView('board');
          return;
        }
        return;
      }

      // Ctrl + N: New note
      if (ctrl && !e.shiftKey && key === 'n') {
        e.preventDefault();
        void store.createNote();
        return;
      }

      // Ctrl + F: Search
      if (ctrl && !e.shiftKey && key === 'f') {
        e.preventDefault();
        store.setActiveView('board');
        store.setSearchOpen(true);
        setTimeout(() => searchInputRef.current?.focus(), 40);
        return;
      }

      // Ctrl + S: Force save
      if (ctrl && !e.shiftKey && key === 's') {
        e.preventDefault();
        void store.flushAllPendingSaves().then(() => {
          store.addToast({ message: 'All notes saved locally.', tone: 'success' });
        });
        return;
      }

      // Ctrl + Shift + T: Toggle Trash view
      if (ctrl && e.shiftKey && key === 't') {
        e.preventDefault();
        store.setActiveView(store.activeView === 'trash' ? 'board' : 'trash');
        return;
      }

      // Ctrl + ,: Open Settings
      if (ctrl && e.key === ',') {
        e.preventDefault();
        store.setSettingsOpen(!store.isSettingsOpen);
        return;
      }

      // Ctrl + Z: Undo last supported action when NOT actively typing in a text field
      if (ctrl && !e.shiftKey && key === 'z' && !editing) {
        if (store.undoStack.length > 0) {
          e.preventDefault();
          void store.undoLastAction();
        }
        return;
      }

      // Delete: Delete selected note when NOT actively typing in a text field
      if (e.key === 'Delete' && !editing && !store.isSettingsOpen && store.activeView === 'board') {
        if (store.selectedNoteId) {
          e.preventDefault();
          void store.softDeleteNote(store.selectedNoteId);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchInputRef]);
}
