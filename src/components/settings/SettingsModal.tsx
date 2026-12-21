import { motion } from 'framer-motion';
import {
  ArchiveRestore,
  Bell,
  Database,
  Download,
  FolderOpen,
  HardDrive,
  Laptop,
  Lock,
  Palette,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useMemoSpaceStore } from '../../stores/useMemoSpaceStore';
import type { AppearanceMode, ReducedMotionPreference } from '../../types/memospace';
import { NOTE_THEMES } from '../../utils/themes';
import { formatBytes } from '../../utils/time';

type SettingsTab = 'general' | 'appearance' | 'storage' | 'privacy';

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5">
      <div>
        <div className="text-xs font-medium text-[var(--ms-text)]">{label}</div>
        <div className="mt-0.5 text-[11px] text-[var(--ms-text-muted)]">{description}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
          checked ? 'bg-[var(--ms-primary)]' : 'bg-zinc-300 dark:bg-zinc-700'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full shadow transition-transform ${
            checked
              ? 'translate-x-[19px] bg-[var(--ms-primary-text)]'
              : 'translate-x-[3px] bg-white'
          }`}
        />
      </button>
    </div>
  );
}

export function SettingsModal() {
  const settings = useMemoSpaceStore((s) => s.settings);
  const storageInfo = useMemoSpaceStore((s) => s.storageInfo);
  const updateSettings = useMemoSpaceStore((s) => s.updateSettings);
  const setSettingsOpen = useMemoSpaceStore((s) => s.setSettingsOpen);
  const refreshNotes = useMemoSpaceStore((s) => s.refreshNotes);
  const refreshStorageInfo = useMemoSpaceStore((s) => s.refreshStorageInfo);
  const addToast = useMemoSpaceStore((s) => s.addToast);
  const appVersion = useMemoSpaceStore((s) => s.appVersion);

  const [tab, setTab] = useState<SettingsTab>('general');
  const [busy, setBusy] = useState(false);

  const tabs: Array<{ id: SettingsTab; label: string; icon: typeof Laptop }> = [
    { id: 'general', label: 'General', icon: Laptop },
    { id: 'appearance', label: 'Appearance', icon: Palette },
    { id: 'storage', label: 'Storage', icon: Database },
    { id: 'privacy', label: 'Privacy', icon: ShieldCheck },
  ];

  const handleExport = async () => {
    setBusy(true);
    try {
      const res = await window.memoSpace.system.exportJson();
      if (res.ok) {
        addToast({
          message: `Exported ${res.data.count} note${res.data.count === 1 ? '' : 's'} to JSON.`,
          tone: 'success',
        });
      } else if (res.error.code !== 'CANCELLED') {
        addToast({ message: `Export failed: ${res.error.message}`, tone: 'error' });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleImport = async () => {
    setBusy(true);
    try {
      const res = await window.memoSpace.system.importJson();
      if (res.ok) {
        await refreshNotes();
        addToast({
          message: `Imported ${res.data.importedCount} note${res.data.importedCount === 1 ? '' : 's'} (${res.data.skippedCount} skipped as duplicates).`,
          tone: 'success',
        });
      } else if (res.error.code !== 'CANCELLED') {
        addToast({ message: `Import failed: ${res.error.message}`, tone: 'error' });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleBackup = async () => {
    setBusy(true);
    try {
      const res = await window.memoSpace.system.createBackup();
      if (res.ok) {
        addToast({
          message: `Database backup saved (${formatBytes(res.data.sizeBytes)}).`,
          tone: 'success',
        });
      } else if (res.error.code !== 'CANCELLED') {
        addToast({ message: `Backup failed: ${res.error.message}`, tone: 'error' });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async () => {
    setBusy(true);
    try {
      const res = await window.memoSpace.system.restoreBackup();
      if (res.ok) {
        await refreshNotes();
        await refreshStorageInfo();
        addToast({
          message: `Backup restored (${res.data.activeNotesCount} active notes).`,
          tone: 'success',
        });
      } else if (res.error.code !== 'CANCELLED') {
        addToast({ message: `Restore failed: ${res.error.message}`, tone: 'error' });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleTestNotification = async () => {
    const res = await window.memoSpace.system.testNotification(
      'MemoSpace Reminder Test',
      'Offline native desktop notifications are working properly.'
    );
    if (res.ok) {
      addToast({ message: 'Test notification sent.', tone: 'info' });
    } else {
      addToast({ message: `Notification failed: ${res.error.message}`, tone: 'error' });
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={() => setSettingsOpen(false)}
      className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="flex h-[540px] w-full max-w-[700px] overflow-hidden rounded-2xl border border-[var(--ms-border-strong)] bg-[var(--ms-surface)] text-[var(--ms-text)] shadow-2xl"
      >
        {/* Sidebar tabs */}
        <aside className="flex w-44 shrink-0 flex-col border-r border-[var(--ms-border)] bg-black/[0.02] p-3 dark:bg-white/[0.02]">
          <h2 className="px-2.5 pb-3 pt-1 text-sm font-semibold tracking-tight">Settings</h2>
          <nav className="flex flex-1 flex-col gap-1">
            {tabs.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium transition ${
                    active
                      ? 'bg-[var(--ms-primary)] text-[var(--ms-primary-text)] shadow-sm'
                      : 'text-[var(--ms-text-muted)] hover:bg-black/5 hover:text-[var(--ms-text)] dark:hover:bg-white/6'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
          <div className="px-2.5 pt-2 text-[10px] text-[var(--ms-text-muted)]">
            MemoSpace v{appVersion}
            <br />
            100% Local-First
          </div>
        </aside>

        {/* Content panel */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--ms-border)] px-5">
            <h3 className="text-sm font-semibold capitalize">{tab}</h3>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="rounded-lg p-1 text-[var(--ms-text-muted)] transition hover:bg-black/5 hover:text-[var(--ms-text)] dark:hover:bg-white/10"
              aria-label="Close settings"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4">
            {tab === 'general' && (
              <div className="divide-y divide-[var(--ms-border)]">
                <ToggleRow
                  label="Launch at startup"
                  description="Automatically open MemoSpace when you log into your desktop (creates ~/.config/autostart/memospace.desktop without root)."
                  checked={settings.launchAtStartup}
                  onChange={(val) => void updateSettings({ launchAtStartup: val })}
                />
                <ToggleRow
                  label="Minimize to system tray"
                  description="Closing the window hides MemoSpace to the tray so reminders continue working in the background."
                  checked={settings.minimizeToTray}
                  onChange={(val) => void updateSettings({ minimizeToTray: val })}
                />
                <ToggleRow
                  label="Start minimized"
                  description="Launch silently into the system tray on startup."
                  checked={settings.startMinimized}
                  onChange={(val) => void updateSettings({ startMinimized: val })}
                />
                <ToggleRow
                  label="Always on top"
                  description="Keep the MemoSpace window above other desktop windows."
                  checked={settings.alwaysOnTop}
                  onChange={(val) => void updateSettings({ alwaysOnTop: val })}
                />
                <ToggleRow
                  label="Cycle colors for new notes"
                  description="Automatically assign a fresh, distinct color every time you create a new sticky note."
                  checked={settings.autoRotateNoteTheme}
                  onChange={(val) => void updateSettings({ autoRotateNoteTheme: val })}
                />

                <div className="py-3">
                  <div className="text-xs font-medium mb-2">
                    {settings.autoRotateNoteTheme
                      ? 'Fixed theme (used when color cycling is off)'
                      : 'Default theme for new notes'}
                  </div>
                  <div className="grid grid-cols-6 gap-2">
                    {NOTE_THEMES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => void updateSettings({ defaultNoteTheme: t.id })}
                        title={t.name}
                        className={`flex flex-col items-center gap-1 rounded-lg border p-1.5 transition ${
                          settings.defaultNoteTheme === t.id
                            ? 'border-[var(--ms-accent)] bg-[var(--ms-accent-soft)]'
                            : 'border-transparent hover:bg-black/5 dark:hover:bg-white/5'
                        }`}
                      >
                        <span
                          className="h-5 w-5 rounded-full border border-black/15"
                          style={{ background: t.swatch }}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 py-3">
                  <label className="text-xs">
                    <span className="text-[var(--ms-text-muted)]">Default width (px)</span>
                    <input
                      type="number"
                      min={220}
                      max={700}
                      value={settings.defaultNoteWidth}
                      onChange={(e) => {
                        const val = Math.max(220, Math.min(700, parseInt(e.target.value, 10) || 292));
                        void updateSettings({ defaultNoteWidth: val });
                      }}
                      className="mt-1 w-full rounded-lg border border-[var(--ms-border-strong)] bg-[var(--ms-surface)] px-2.5 py-1.5 text-xs"
                    />
                  </label>
                  <label className="text-xs">
                    <span className="text-[var(--ms-text-muted)]">Default height (px)</span>
                    <input
                      type="number"
                      min={170}
                      max={700}
                      value={settings.defaultNoteHeight}
                      onChange={(e) => {
                        const val = Math.max(170, Math.min(700, parseInt(e.target.value, 10) || 268));
                        void updateSettings({ defaultNoteHeight: val });
                      }}
                      className="mt-1 w-full rounded-lg border border-[var(--ms-border-strong)] bg-[var(--ms-surface)] px-2.5 py-1.5 text-xs"
                    />
                  </label>
                </div>
              </div>
            )}

            {tab === 'appearance' && (
              <div className="space-y-4">
                <div>
                  <div className="mb-2 text-xs font-medium">Workspace theme</div>
                  <div className="grid grid-cols-3 gap-2">
                    {(['light', 'dark', 'system'] as AppearanceMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => void updateSettings({ appearanceMode: mode })}
                        className={`rounded-xl border px-3 py-2.5 text-xs font-medium capitalize transition ${
                          settings.appearanceMode === mode
                            ? 'border-[var(--ms-primary)] bg-[var(--ms-primary)] text-[var(--ms-primary-text)]'
                            : 'border-[var(--ms-border)] text-[var(--ms-text-muted)] hover:bg-black/5 dark:hover:bg-white/5'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="divide-y divide-[var(--ms-border)] border-t border-[var(--ms-border)] pt-1">
                  <ToggleRow
                    label="Compact mode"
                    description="Slightly tighter workspace filter bar and chrome spacing."
                    checked={settings.compactMode}
                    onChange={(val) => void updateSettings({ compactMode: val })}
                  />
                  <ToggleRow
                    label="Enable micro-animations"
                    description="Smooth scale, fade, pin, and search transitions powered by Framer Motion."
                    checked={settings.animationsEnabled}
                    onChange={(val) => void updateSettings({ animationsEnabled: val })}
                  />
                </div>

                <div className="border-t border-[var(--ms-border)] pt-3">
                  <div className="mb-2 text-xs font-medium">Reduced motion preference</div>
                  <div className="grid grid-cols-3 gap-2">
                    {(['system', 'on', 'off'] as ReducedMotionPreference[]).map((pref) => (
                      <button
                        key={pref}
                        type="button"
                        onClick={() => void updateSettings({ reducedMotion: pref })}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium capitalize transition ${
                          settings.reducedMotion === pref
                            ? 'border-[var(--ms-primary)] bg-[var(--ms-primary)] text-[var(--ms-primary-text)]'
                            : 'border-[var(--ms-border)] text-[var(--ms-text-muted)] hover:bg-black/5 dark:hover:bg-white/5'
                        }`}
                      >
                        {pref === 'on' ? 'Always reduce' : pref === 'off' ? 'Full motion' : 'Follow system'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === 'storage' && (
              <div className="space-y-4">
                <div className="rounded-xl border border-[var(--ms-border)] bg-black/[0.02] p-3.5 dark:bg-white/[0.02]">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      <HardDrive className="h-3.5 w-3.5 text-[var(--ms-text-muted)]" />
                      <span>Local SQLite Database</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void window.memoSpace.system.openDataFolder()}
                      className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[var(--ms-accent)] hover:bg-[var(--ms-accent-soft)]"
                    >
                      <FolderOpen className="h-3 w-3" />
                      Open Folder
                    </button>
                  </div>
                  <div className="mt-2 break-all rounded-lg bg-black/5 px-2.5 py-1.5 font-mono text-[10.5px] text-[var(--ms-text-muted)] dark:bg-white/5">
                    {storageInfo?.dbPath ?? '~/.local/share/memospace/memospace.db'}
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg border border-[var(--ms-border)] bg-[var(--ms-surface)] py-2">
                      <div className="text-base font-semibold tabular-nums">
                        {storageInfo?.activeNotesCount ?? 0}
                      </div>
                      <div className="text-[10px] text-[var(--ms-text-muted)]">Active notes</div>
                    </div>
                    <div className="rounded-lg border border-[var(--ms-border)] bg-[var(--ms-surface)] py-2">
                      <div className="text-base font-semibold tabular-nums">
                        {storageInfo?.deletedNotesCount ?? 0}
                      </div>
                      <div className="text-[10px] text-[var(--ms-text-muted)]">In trash (24h)</div>
                    </div>
                    <div className="rounded-lg border border-[var(--ms-border)] bg-[var(--ms-surface)] py-2">
                      <div className="text-base font-semibold tabular-nums">
                        {formatBytes(storageInfo?.dbSizeBytes ?? 0)}
                      </div>
                      <div className="text-[10px] text-[var(--ms-text-muted)]">Database size</div>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="mb-2 text-xs font-semibold">Portable JSON Export & Import</div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleExport()}
                      className="flex items-center justify-center gap-2 rounded-xl border border-[var(--ms-border-strong)] px-3 py-2.5 text-xs font-medium transition hover:bg-black/5 disabled:opacity-50 dark:hover:bg-white/6"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export JSON
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleImport()}
                      className="flex items-center justify-center gap-2 rounded-xl border border-[var(--ms-border-strong)] px-3 py-2.5 text-xs font-medium transition hover:bg-black/5 disabled:opacity-50 dark:hover:bg-white/6"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Import JSON
                    </button>
                  </div>
                </div>

                <div>
                  <div className="mb-2 text-xs font-semibold">SQLite Database Backup</div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleBackup()}
                      className="flex items-center justify-center gap-2 rounded-xl border border-[var(--ms-border-strong)] px-3 py-2.5 text-xs font-medium transition hover:bg-black/5 disabled:opacity-50 dark:hover:bg-white/6"
                    >
                      <Database className="h-3.5 w-3.5" />
                      Create Backup
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRestore()}
                      className="flex items-center justify-center gap-2 rounded-xl border border-[var(--ms-border-strong)] px-3 py-2.5 text-xs font-medium transition hover:bg-black/5 disabled:opacity-50 dark:hover:bg-white/6"
                    >
                      <ArchiveRestore className="h-3.5 w-3.5" />
                      Restore Backup
                    </button>
                  </div>
                </div>

                {storageInfo?.autostartFilePath && (
                  <div className="text-[10.5px] text-[var(--ms-text-muted)]">
                    Linux autostart entry:{' '}
                    <span className="font-mono">{storageInfo.autostartFilePath}</span> (
                    {storageInfo.autostartEnabled ? 'enabled' : 'disabled'})
                  </div>
                )}
              </div>
            )}

            {tab === 'privacy' && (
              <div className="space-y-4">
                <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/8 p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    <Lock className="h-4 w-4" />
                    <span>Zero-Network Local-First Architecture</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--ms-text-muted)]">
                    All your sticky notes, themes, reminders, and settings stay strictly on your local computer inside SQLite.
                    External HTTP/WebSocket requests are blocked at the Electron session level and by a strict Content Security Policy (<code className="font-mono text-[10.5px]">connect-src 'none'</code>).
                  </p>
                </div>

                <ul className="space-y-2 text-xs text-[var(--ms-text)]">
                  {[
                    'No cloud synchronization or external database',
                    'No user account, login, or authentication required',
                    'No analytics, telemetry, crash reporting, or tracking',
                    'No external API calls or remote fonts',
                    'Electron sandbox: true, contextIsolation: true, nodeIntegration: false',
                  ].map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <div className="border-t border-[var(--ms-border)] pt-4">
                  <button
                    type="button"
                    onClick={() => void handleTestNotification()}
                    className="flex items-center gap-2 rounded-xl border border-[var(--ms-border-strong)] px-3.5 py-2 text-xs font-medium transition hover:bg-black/5 dark:hover:bg-white/6"
                  >
                    <Bell className="h-3.5 w-3.5 text-[var(--ms-text-muted)]" />
                    Send Test Offline Notification
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
