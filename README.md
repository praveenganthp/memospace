# MemoSpace — Local-First Desktop Sticky Notes

MemoSpace is a private, 100% offline desktop sticky-notes application built with **Electron**, **React 19**, **TypeScript**, **Vite**, **Tailwind CSS**, **Framer Motion**, **Zustand**, and **SQLite (`better-sqlite3`)**.

## Core Philosophy

- **100% local-first** — all notes, themes, layouts, reminders, and settings live on your machine in SQLite.
- **Zero network access** — enforced via both a strict Content Security Policy (`connect-src 'none'`) and Electron `session.webRequest` blocking all external HTTP/WS requests.
- **No accounts, no cloud sync, no telemetry, no analytics.**
- **Data durability** — SQLite WAL mode with debounced auto-save, flush on blur/quit/Ctrl+S, and transactional operations.

## Data Storage & Autostart Paths (Linux)

- **SQLite Database:** `~/.local/share/memospace/memospace.db` (respects `XDG_DATA_HOME`)
- **XDG Autostart Entry:** `~/.config/autostart/memospace.desktop` (managed from *Settings → General → Launch at startup* without root permissions)

## Key Features

- **Freeform Sticky Note Canvas:** Drag, resize, pin, duplicate, and edit unlimited scrollable notes. Exact positions and dimensions are restored across restarts without auto-rearranging.
- **12 Curated Themes + Live Customizer:** Classic Yellow, Soft Pink, Ocean Blue, Mint Green, Lavender, Peach, Dark Graphite, Midnight Blue, Forest Green, Sunset Orange, Minimal White, and Transparent Glass — plus custom background color, text color, opacity, border radius, and shadow intensity with live preview before applying.
- **24-Hour Trash Recovery:** Deleting a note sets `deleted_at` and `expires_at` (+24h), shows an immediate **Undo** toast, and moves it to *Recently Deleted* with a live recovery countdown. Expired notes are automatically removed on startup and periodically (even after multi-day offline periods).
- **Time & Offline Reminders:** Live desktop clock, relative timestamps (exact timestamp on hover and in *Note Details*), and native desktop notifications that persist across restarts without duplicates.
- **Search & Organization:** Search titles and content, filter by Pinned / Recently Edited / Recently Created / Reminders, optional categories (`General`, `Personal`, `Work`, `Learning`, `Ideas`, `Reminders`), and theme filter.
- **Desktop Integration:** System tray icon (Open, New Sticky Note, Show/Hide, Settings, Quit), minimize-to-tray option, remembered window bounds, single-instance lock, and optional always-on-top mode.
- **Backup & Portability:** Local SQLite online backups, restore with validation, and portable JSON export/import with duplicate skipping.

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl + N` | New sticky note |
| `Ctrl + F` | Open/focus search |
| `Ctrl + S` | Force save all pending changes |
| `Ctrl + Z` | Undo last supported action (outside text inputs) |
| `Delete` | Move selected note to trash (outside text inputs) |
| `Ctrl + Shift + T` | Toggle Recently Deleted (Trash) |
| `Ctrl + ,` | Open Settings |
| `Escape` | Close modal, exit search, or return from Trash |

## Development, Testing & Packaging

```bash
npm install
npm run typecheck
npm run build
npm run start       # Run desktop app locally
npm run test:db     # Run Vitest suite inside the Electron runtime
npm run dist:linux  # Build Linux AppImage and .deb installers into release/
```

## Installing on Ubuntu / Debian Linux

```bash
# Option 1: Install the .deb package
sudo dpkg -i release/memospace_1.0.0_amd64.deb

# Option 2: Run the portable AppImage
chmod +x release/MemoSpace-1.0.0.AppImage
./release/MemoSpace-1.0.0.AppImage
```
