import { create } from 'zustand';
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type CreateNoteInput,
  type NoteCategory,
  type NoteRecord,
  type NoteThemeId,
  type StorageInfo,
  type SyncStatus,
  type UpdateNoteInput,
} from '../types/memospace';
import { pickNextDistinctTheme } from '../utils/themes';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';
export type WorkspaceView = 'board' | 'trash';
export type FilterMode = 'all' | 'pinned' | 'recent' | 'created' | 'reminders';

export type UndoEntry =
  | { kind: 'delete'; noteId: string; title: string }
  | { kind: 'update'; noteId: string; title: string; previous: Partial<UpdateNoteInput> };

export interface ToastItem {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'warning' | 'error';
  actionLabel?: string;
  onAction?: () => void;
}

const pendingUpdates = new Map<string, UpdateNoteInput>();
const debounceTimers = new Map<string, ReturnType<typeof setTimeout>>();
let creatingInFlight = false;
let lastCreatedTheme: NoteThemeId | null = null;

interface MemoSpaceState {
  notes: NoteRecord[];
  trashedNotes: NoteRecord[];
  settings: AppSettings;
  storageInfo: StorageInfo | null;
  activeView: WorkspaceView;
  isSettingsOpen: boolean;
  isLoading: boolean;
  isMaximized: boolean;
  selectedNoteId: string | null;
  highlightedNoteId: string | null;
  searchQuery: string;
  isSearchOpen: boolean;
  filterMode: FilterMode;
  categoryFilter: NoteCategory | 'all';
  themeFilter: NoteThemeId | 'all';
  saveStatus: SaveStatus;
  saveErrorMessage: string | null;
  undoStack: UndoEntry[];
  toasts: ToastItem[];
  lastDeletedNote: NoteRecord | null;
  appVersion: string;
  syncStatus: SyncStatus | null;
  settingsTab: 'general' | 'appearance' | 'sync' | 'storage' | 'privacy';

  // Actions
  initialize: () => Promise<void>;
  refreshNotes: () => Promise<void>;
  refreshStorageInfo: () => Promise<void>;
  setActiveView: (view: WorkspaceView) => void;
  setSettingsOpen: (open: boolean, tab?: 'general' | 'appearance' | 'sync' | 'storage' | 'privacy') => void;
  setSettingsTab: (tab: 'general' | 'appearance' | 'sync' | 'storage' | 'privacy') => void;
  setSyncStatus: (status: SyncStatus) => void;
  setSelectedNoteId: (id: string | null) => void;
  highlightNote: (id: string) => void;
  setSearchQuery: (query: string) => void;
  setSearchOpen: (open: boolean) => void;
  setFilterMode: (mode: FilterMode) => void;
  setCategoryFilter: (cat: NoteCategory | 'all') => void;
  setThemeFilter: (theme: NoteThemeId | 'all') => void;
  setIsMaximized: (val: boolean) => void;

  createNote: (override?: CreateNoteInput) => Promise<NoteRecord | null>;
  duplicateNote: (id: string) => Promise<NoteRecord | null>;
  patchNoteLocalAndSave: (patch: UpdateNoteInput, options?: { debounceMs?: number; recordUndo?: boolean }) => void;
  commitNoteUpdate: (patch: UpdateNoteInput, options?: { recordUndo?: boolean }) => Promise<boolean>;
  flushAllPendingSaves: () => Promise<void>;
  bringToFront: (id: string) => void;

  softDeleteNote: (id: string) => Promise<void>;
  restoreNote: (id: string) => Promise<void>;
  permanentDeleteNote: (id: string) => Promise<void>;
  emptyTrash: () => Promise<void>;
  undoLastAction: () => Promise<void>;

  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  addToast: (toast: Omit<ToastItem, 'id'>) => string;
  dismissToast: (id: string) => void;
}

function mergePending(existing: UpdateNoteInput | undefined, next: UpdateNoteInput): UpdateNoteInput {
  if (!existing) return { ...next };
  return { ...existing, ...next };
}

function computeSmartSpawnPosition(notes: NoteRecord[], defaultWidth: number, defaultHeight: number) {
  const step = 32;
  const cols = Math.max(1, Math.floor((window.innerWidth - 100) / (defaultWidth + 24)));
  const count = notes.length;
  const baseCol = count % cols;
  const baseRow = Math.floor(count / cols) % 6;
  const x = 36 + baseCol * (defaultWidth + 24) + (Math.floor(count / (cols * 6)) * step);
  const y = 32 + baseRow * (Math.min(defaultHeight, 220) + 28) + (Math.floor(count / (cols * 6)) * step);
  return { x: Math.round(x), y: Math.round(y) };
}

export const useMemoSpaceStore = create<MemoSpaceState>((set, get) => ({
  notes: [],
  trashedNotes: [],
  settings: DEFAULT_SETTINGS,
  storageInfo: null,
  activeView: 'board',
  isSettingsOpen: false,
  isLoading: true,
  isMaximized: false,
  selectedNoteId: null,
  highlightedNoteId: null,
  searchQuery: '',
  isSearchOpen: false,
  filterMode: 'all',
  categoryFilter: 'all',
  themeFilter: 'all',
  saveStatus: 'idle',
  saveErrorMessage: null,
  undoStack: [],
  toasts: [],
  lastDeletedNote: null,
  appVersion: '1.1.0',
  syncStatus: null,
  settingsTab: 'general',

  initialize: async () => {
    set({ isLoading: true });
    try {
      const [activeRes, trashedRes, settingsRes, storageRes, maxRes, verRes, syncRes] = await Promise.all([
        window.memoSpace.notes.listActive(),
        window.memoSpace.notes.listTrashed(),
        window.memoSpace.settings.getAll(),
        window.memoSpace.settings.getStorageInfo(),
        window.memoSpace.system.isMaximized(),
        window.memoSpace.system.getAppVersion(),
        window.memoSpace.sync.getStatus(),
      ]);

      set({
        notes: activeRes.ok ? activeRes.data : [],
        trashedNotes: trashedRes.ok ? trashedRes.data : [],
        settings: settingsRes.ok ? settingsRes.data : DEFAULT_SETTINGS,
        storageInfo: storageRes.ok ? storageRes.data : null,
        isMaximized: maxRes.ok ? maxRes.data : false,
        appVersion: verRes.ok ? verRes.data : '1.1.0',
        syncStatus: syncRes.ok ? syncRes.data : null,
        saveStatus: activeRes.ok ? 'saved' : 'error',
        saveErrorMessage: activeRes.ok ? null : activeRes.error.message,
        isLoading: false,
      });
    } catch (err) {
      set({
        isLoading: false,
        saveStatus: 'error',
        saveErrorMessage: err instanceof Error ? err.message : 'Failed to load database',
      });
    }
  },

  refreshNotes: async () => {
    const [activeRes, trashedRes, storageRes] = await Promise.all([
      window.memoSpace.notes.listActive(),
      window.memoSpace.notes.listTrashed(),
      window.memoSpace.settings.getStorageInfo(),
    ]);
    set((state) => ({
      notes: activeRes.ok ? activeRes.data : state.notes,
      trashedNotes: trashedRes.ok ? trashedRes.data : state.trashedNotes,
      storageInfo: storageRes.ok ? storageRes.data : state.storageInfo,
    }));
  },

  refreshStorageInfo: async () => {
    const res = await window.memoSpace.settings.getStorageInfo();
    if (res.ok) set({ storageInfo: res.data });
  },

  setActiveView: (view) => set({ activeView: view }),
  setSettingsOpen: (open, tab) => {
    set((state) => ({
      isSettingsOpen: open,
      settingsTab: tab ?? state.settingsTab,
    }));
    if (open) void get().refreshStorageInfo();
  },
  setSettingsTab: (tab) => set({ settingsTab: tab }),
  setSyncStatus: (syncStatus) => set({ syncStatus }),
  setSelectedNoteId: (id) => set({ selectedNoteId: id }),

  highlightNote: (id) => {
    set({ activeView: 'board', selectedNoteId: id, highlightedNoteId: id });
    setTimeout(() => {
      if (get().highlightedNoteId === id) {
        set({ highlightedNoteId: null });
      }
    }, 2200);
  },

  setSearchQuery: (query) => set({ searchQuery: query }),
  setSearchOpen: (open) =>
    set((state) => ({
      isSearchOpen: open,
      searchQuery: open ? state.searchQuery : '',
    })),
  setFilterMode: (mode) => set({ filterMode: mode }),
  setCategoryFilter: (cat) => set({ categoryFilter: cat }),
  setThemeFilter: (theme) => set({ themeFilter: theme }),
  setIsMaximized: (val) => set({ isMaximized: val }),

  createNote: async (override) => {
    if (creatingInFlight) return null;
    creatingInFlight = true;
    set({ saveStatus: 'saving', saveErrorMessage: null });

    try {
      const { notes, settings } = get();
      const pos = computeSmartSpawnPosition(
        notes,
        settings.defaultNoteWidth,
        settings.defaultNoteHeight
      );
      const maxZ = notes.reduce((max, n) => Math.max(max, n.zIndex), 0);

      const chosenTheme: NoteThemeId =
        override?.theme ??
        (settings.autoRotateNoteTheme
          ? pickNextDistinctTheme(notes, lastCreatedTheme)
          : settings.defaultNoteTheme);

      const payload: CreateNoteInput = {
        id: crypto.randomUUID(),
        title: '',
        content: '',
        theme: chosenTheme,
        category: 'general',
        positionX: pos.x,
        positionY: pos.y,
        width: settings.defaultNoteWidth,
        height: settings.defaultNoteHeight,
        zIndex: maxZ + 1,
        ...override,
      };
      lastCreatedTheme = payload.theme ?? chosenTheme;

      const res = await window.memoSpace.notes.create(payload);
      if (!res.ok) {
        set({ saveStatus: 'error', saveErrorMessage: res.error.message });
        get().addToast({ message: `Failed to create note: ${res.error.message}`, tone: 'error' });
        return null;
      }

      set((state) => ({
        notes: state.notes.some((n) => n.id === res.data.id)
          ? state.notes
          : [...state.notes, res.data],
        activeView: 'board',
        selectedNoteId: res.data.id,
        saveStatus: 'saved',
        saveErrorMessage: null,
      }));
      void get().refreshStorageInfo();
      return res.data;
    } finally {
      creatingInFlight = false;
    }
  },

  duplicateNote: async (id) => {
    const source = get().notes.find((n) => n.id === id);
    if (!source) return null;
    return get().createNote({
      title: source.title ? `${source.title} (copy)` : '',
      content: source.content,
      theme: source.theme,
      category: source.category,
      customBackground: source.customBackground,
      customTextColor: source.customTextColor,
      customOpacity: source.customOpacity,
      customBorderRadius: source.customBorderRadius,
      customShadowIntensity: source.customShadowIntensity,
      positionX: source.positionX + 28,
      positionY: source.positionY + 28,
      width: source.width,
      height: source.height,
    });
  },

  patchNoteLocalAndSave: (patch, options) => {
    const debounceMs = options?.debounceMs ?? 380;

    if (options?.recordUndo) {
      const current = get().notes.find((n) => n.id === patch.id);
      if (current) {
        const previous: Partial<UpdateNoteInput> = {};
        if (patch.theme !== undefined) previous.theme = current.theme;
        if (patch.isPinned !== undefined) previous.isPinned = current.isPinned;
        if (patch.customBackground !== undefined) previous.customBackground = current.customBackground;
        if (patch.customTextColor !== undefined) previous.customTextColor = current.customTextColor;
        set((state) => ({
          undoStack: [
            ...state.undoStack.slice(-19),
            { kind: 'update', noteId: current.id, title: current.title || 'Untitled note', previous },
          ],
        }));
      }
    }

    // Immediate optimistic UI update
    const nowIso = new Date().toISOString();
    const isContentMutation =
      patch.title !== undefined ||
      patch.content !== undefined ||
      patch.theme !== undefined ||
      patch.category !== undefined ||
      patch.isPinned !== undefined ||
      patch.reminderAt !== undefined;

    set((state) => ({
      notes: state.notes.map((n) =>
        n.id === patch.id
          ? {
              ...n,
              ...patch,
              ...(isContentMutation ? { updatedAt: nowIso } : {}),
            }
          : n
      ),
      saveStatus: 'saving',
      saveErrorMessage: null,
    }));

    const existingPending = pendingUpdates.get(patch.id);
    pendingUpdates.set(patch.id, mergePending(existingPending, patch));

    const prevTimer = debounceTimers.get(patch.id);
    if (prevTimer) clearTimeout(prevTimer);

    const timer = setTimeout(() => {
      debounceTimers.delete(patch.id);
      const payload = pendingUpdates.get(patch.id);
      if (!payload) return;
      pendingUpdates.delete(patch.id);
      void get().commitNoteUpdate(payload);
    }, debounceMs);

    debounceTimers.set(patch.id, timer);
  },

  commitNoteUpdate: async (patch, options) => {
    // Clear any queued debounce timer for the same note when flushing merged update
    const queuedTimer = debounceTimers.get(patch.id);
    if (queuedTimer) {
      clearTimeout(queuedTimer);
      debounceTimers.delete(patch.id);
    }
    const queued = pendingUpdates.get(patch.id);
    const mergedPayload = mergePending(queued, patch);
    pendingUpdates.delete(patch.id);

    if (options?.recordUndo) {
      const current = get().notes.find((n) => n.id === patch.id);
      if (current) {
        const previous: Partial<UpdateNoteInput> = {};
        if (patch.theme !== undefined) previous.theme = current.theme;
        if (patch.isPinned !== undefined) previous.isPinned = current.isPinned;
        if (patch.category !== undefined) previous.category = current.category;
        if (patch.customBackground !== undefined) previous.customBackground = current.customBackground;
        if (patch.customTextColor !== undefined) previous.customTextColor = current.customTextColor;
        if (patch.customOpacity !== undefined) previous.customOpacity = current.customOpacity;
        if (patch.customBorderRadius !== undefined) {
          previous.customBorderRadius = current.customBorderRadius;
        }
        if (patch.customShadowIntensity !== undefined) {
          previous.customShadowIntensity = current.customShadowIntensity;
        }
        set((state) => ({
          undoStack: [
            ...state.undoStack.slice(-19),
            { kind: 'update', noteId: current.id, title: current.title || 'Untitled note', previous },
          ],
        }));
      }
    }

    set({ saveStatus: 'saving', saveErrorMessage: null });

    const res = await window.memoSpace.notes.update(mergedPayload);
    if (!res.ok) {
      set({ saveStatus: 'error', saveErrorMessage: res.error.message });
      get().addToast({
        message: `Save failed: ${res.error.message}`,
        tone: 'error',
      });
      return false;
    }

    set((state) => {
      const hasMorePending = pendingUpdates.size > 0 || debounceTimers.size > 0;
      return {
        notes: state.notes.map((n) => (n.id === res.data.id ? res.data : n)),
        saveStatus: hasMorePending ? 'saving' : 'saved',
        saveErrorMessage: null,
      };
    });
    return true;
  },

  flushAllPendingSaves: async () => {
    for (const timer of debounceTimers.values()) {
      clearTimeout(timer);
    }
    debounceTimers.clear();

    const entries = Array.from(pendingUpdates.values());
    pendingUpdates.clear();

    if (entries.length === 0) return;

    set({ saveStatus: 'saving' });
    let allOk = true;
    for (const entry of entries) {
      const res = await window.memoSpace.notes.update(entry);
      if (!res.ok) {
        allOk = false;
        set({ saveStatus: 'error', saveErrorMessage: res.error.message });
      } else {
        set((state) => ({
          notes: state.notes.map((n) => (n.id === res.data.id ? res.data : n)),
        }));
      }
    }
    if (allOk) {
      set({ saveStatus: 'saved', saveErrorMessage: null });
    }
  },

  bringToFront: (id) => {
    const notes = get().notes;
    const note = notes.find((n) => n.id === id);
    if (!note) return;
    const maxZ = notes.reduce((max, n) => Math.max(max, n.zIndex), 0);
    if (note.zIndex >= maxZ && notes.filter((n) => n.zIndex === maxZ).length === 1) {
      set({ selectedNoteId: id });
      return;
    }
    const nextZ = maxZ + 1;
    set((state) => ({
      selectedNoteId: id,
      notes: state.notes.map((n) => (n.id === id ? { ...n, zIndex: nextZ } : n)),
    }));
    get().patchNoteLocalAndSave({ id, zIndex: nextZ }, { debounceMs: 250 });
  },

  softDeleteNote: async (id) => {
    // Flush pending edits first so trash retains the very latest text!
    const queuedTimer = debounceTimers.get(id);
    if (queuedTimer) {
      clearTimeout(queuedTimer);
      debounceTimers.delete(id);
    }
    const queued = pendingUpdates.get(id);
    if (queued) {
      pendingUpdates.delete(id);
      await window.memoSpace.notes.update(queued);
    }

    set({ saveStatus: 'saving' });
    const res = await window.memoSpace.notes.softDelete(id);
    if (!res.ok) {
      set({ saveStatus: 'error', saveErrorMessage: res.error.message });
      get().addToast({ message: `Failed to delete note: ${res.error.message}`, tone: 'error' });
      return;
    }

    set((state) => ({
      notes: state.notes.filter((n) => n.id !== id),
      trashedNotes: [res.data, ...state.trashedNotes.filter((n) => n.id !== id)],
      selectedNoteId: state.selectedNoteId === id ? null : state.selectedNoteId,
      lastDeletedNote: res.data,
      undoStack: [
        ...state.undoStack.slice(-19),
        { kind: 'delete', noteId: res.data.id, title: res.data.title || 'Untitled note' },
      ],
      saveStatus: 'saved',
      saveErrorMessage: null,
    }));

    void get().refreshStorageInfo();

    get().addToast({
      message: 'Note moved to trash.',
      tone: 'info',
      actionLabel: 'Undo',
      onAction: () => {
        void get().restoreNote(res.data.id);
      },
    });
  },

  restoreNote: async (id) => {
    set({ saveStatus: 'saving' });
    const res = await window.memoSpace.notes.restore(id);
    if (!res.ok) {
      set({ saveStatus: 'error', saveErrorMessage: res.error.message });
      get().addToast({ message: `Restore failed: ${res.error.message}`, tone: 'error' });
      return;
    }

    set((state) => ({
      trashedNotes: state.trashedNotes.filter((n) => n.id !== id),
      notes: state.notes.some((n) => n.id === id)
        ? state.notes.map((n) => (n.id === id ? res.data : n))
        : [...state.notes, res.data],
      selectedNoteId: res.data.id,
      saveStatus: 'saved',
      saveErrorMessage: null,
    }));
    void get().refreshStorageInfo();
    get().addToast({ message: 'Note restored to workspace.', tone: 'success' });
  },

  permanentDeleteNote: async (id) => {
    const res = await window.memoSpace.notes.permanentDelete(id);
    if (!res.ok) {
      get().addToast({ message: `Delete failed: ${res.error.message}`, tone: 'error' });
      return;
    }
    set((state) => ({
      trashedNotes: state.trashedNotes.filter((n) => n.id !== id),
      saveStatus: 'saved',
    }));
    void get().refreshStorageInfo();
    get().addToast({ message: 'Note permanently deleted.', tone: 'info' });
  },

  emptyTrash: async () => {
    const res = await window.memoSpace.notes.emptyTrash();
    if (!res.ok) {
      get().addToast({ message: `Failed to empty trash: ${res.error.message}`, tone: 'error' });
      return;
    }
    set({ trashedNotes: [], saveStatus: 'saved' });
    void get().refreshStorageInfo();
    get().addToast({
      message: `Removed ${res.data.removedCount} expired/trashed note${res.data.removedCount === 1 ? '' : 's'}.`,
      tone: 'info',
    });
  },

  undoLastAction: async () => {
    const stack = get().undoStack;
    if (stack.length === 0) return;
    const last = stack[stack.length - 1];
    set({ undoStack: stack.slice(0, -1) });

    if (last.kind === 'delete') {
      await get().restoreNote(last.noteId);
    } else if (last.kind === 'update') {
      await get().commitNoteUpdate({ id: last.noteId, ...last.previous });
      get().addToast({ message: 'Action undone.', tone: 'info' });
    }
  },

  updateSettings: async (patch) => {
    const prev = get().settings;
    set({ settings: { ...prev, ...patch } });
    const res = await window.memoSpace.settings.update(patch);
    if (!res.ok) {
      set({ settings: prev });
      get().addToast({ message: `Failed to save setting: ${res.error.message}`, tone: 'error' });
      return;
    }
    set({ settings: res.data });
    void get().refreshStorageInfo();
  },

  addToast: (toast) => {
    const id = crypto.randomUUID();
    set((state) => ({
      toasts: [...state.toasts.slice(-3), { ...toast, id }],
    }));
    setTimeout(() => {
      get().dismissToast(id);
    }, toast.actionLabel ? 6000 : 3800);
    return id;
  },

  dismissToast: (id) => {
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    }));
  },
}));
