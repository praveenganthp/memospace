# MemoSpace

A private, 100% offline, local-first desktop sticky-notes application for Linux. Built with Electron, React 19, TypeScript, Vite, Tailwind CSS, Framer Motion, Zustand, and SQLite (`better-sqlite3`).

No accounts. No cloud sync. No external API calls. All notes, themes, layouts, reminders, and settings stay in a local SQLite database on your computer.

---

## Download & Install (Linux x64)

Download the latest release from [GitHub Releases](https://github.com/praveenganthp/memospace/releases/latest):

### Debian / Ubuntu (`.deb`)

```bash
sudo dpkg -i memospace_1.0.0_amd64.deb
sudo apt-get install -f   # only if dpkg reports missing dependencies
```

Launch from your application menu or run `memospace &`.

### Any Linux Distribution (`AppImage`)

```bash
chmod +x MemoSpace-1.0.0.AppImage
./MemoSpace-1.0.0.AppImage
```

Verify downloads against the `SHA256SUMS.txt` file attached to each release.

---

## Screenshots

| Light Mode | Dark Mode |
| --- | --- |
| ![MemoSpace Light Mode](docs/screenshots/light-mode.png) | ![MemoSpace Dark Mode](docs/screenshots/dark-mode.png) |

---

## Features

- **Local-First SQLite Storage:** Stored at `~/.local/share/memospace/memospace.db` (respects `XDG_DATA_HOME`) using WAL mode, transactional writes, debounced auto-save, and explicit flush on blur, quit, and `Ctrl+S`. The status indicator only shows **Saved** after SQLite confirms the write.
- **Freeform Workspace Canvas:** Create unlimited scrollable notes, drag them anywhere, and resize them individually. Exact positions and dimensions persist across restarts without auto-rearranging.
- **12 Curated Themes + Live Customizer:** Classic Yellow, Ocean Blue, Mint Green, Soft Pink, Lavender, Peach, Sunset Orange, Minimal White, Midnight Blue, Forest Green, Dark Graphite, and Transparent Glass. Each note has its own independent style with custom background color, text color, opacity, border radius, and shadow intensity previewed before applying.
- **Automatic Color Rotation:** Every new note opens in a fresh, distinct color automatically (can be toggled off in *Settings → General → Cycle colors for new notes* or from the toolbar palette menu).
- **24-Hour Trash Recovery:** Deleting a note sets `deleted_at` and `expires_at` (+24h), shows an immediate **Undo** toast, and moves it to *Recently Deleted* with a live countdown. Restoring preserves content, theme, position, dimensions, and creation date. Expired notes are automatically cleaned up on startup and periodically—even after multi-day offline gaps.
- **Offline Reminders:** Set quick presets (10m, 30m, 1h, Tomorrow 9 AM) or custom date/time reminders. Due reminders trigger native Linux desktop notifications completely offline and persist notification state to prevent duplicates across restarts.
- **Search & Organization:** Search across titles and content, switch between *All*, *Pinned*, *Edited*, *Created*, and *Reminders*, and filter by optional category (`General`, `Personal`, `Work`, `Learning`, `Ideas`, `Reminders`) or color.
- **Desktop Integration:** System tray icon (Open, New Sticky Note, Show/Hide, Settings, Quit), optional minimize-to-tray, remembered window bounds, single-instance lock, optional always-on-top mode, and rootless Linux autostart via `~/.config/autostart/memospace.desktop`.
- **Backup & Portability:** Create and restore validated local SQLite backups, plus portable JSON export/import with duplicate skipping.

---

## Offline & Security Model

- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`
- Self-contained preload bridge exposing only typed IPC methods (`window.memoSpace`)
- Strict `zod` validation on all IPC inputs returning typed `{ ok, data | error }` results
- Strict Content Security Policy (`connect-src 'none'`) and Electron `session.webRequest` blocking external HTTP/WebSocket traffic in production
- All database operations isolated inside the Electron main process

---

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl + N` | New sticky note |
| `Ctrl + F` | Open and focus search |
| `Ctrl + S` | Force save all pending changes |
| `Ctrl + Z` | Undo last supported action (outside text inputs) |
| `Delete` | Move selected note to trash (outside text inputs) |
| `Ctrl + Shift + T` | Toggle Recently Deleted (Trash) |
| `Ctrl + ,` | Open Settings |
| `Escape` | Close modal, exit search, or return from Trash |

---

## Data Paths (Linux)

| Purpose | Path |
| --- | --- |
| SQLite database | `~/.local/share/memospace/memospace.db` |
| Autostart desktop entry | `~/.config/autostart/memospace.desktop` |

---

## Build From Source

```bash
git clone https://github.com/praveenganthp/memospace.git
cd memospace
npm install
npm run typecheck
npm run test:db     # Run test suite inside the Electron runtime
npm run build
npm run start       # Launch locally
npm run dist:linux  # Build .AppImage and .deb packages into release/
```

---

## License

[MIT](LICENSE)
