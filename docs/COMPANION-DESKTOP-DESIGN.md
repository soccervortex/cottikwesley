# ModPlatform Companion — desktop product design

## Product direction

The companion is a first-class ModPlatform desktop client for Windows and Linux. It is not a terminal wrapper and it is not a thin browser shell. The app combines the ModPlatform discovery experience with a safe local installer and a background sync service.

The visual language is called **Obsidian Signal**:

- deep near-black canvas with layered graphite surfaces;
- electric indigo for navigation and primary actions;
- mint green for verified, installed and ready states;
- warm amber for attention and manual action;
- restrained borders, large editorial headings and dense utility data;
- subtle motion only where it communicates loading, progress or state change.

The desktop app must feel like the same product as the website while being more operational: the website inspires discovery; the desktop app makes installation effortless.

## Information architecture

The left rail is persistent on desktop and collapses into a compact icon rail at narrow widths.

1. **Overview** — detected games, active downloads, queue health and a “continue discovering” strip.
2. **Discover** — searchable ModPlatform catalog with game, loader, version and category filters.
3. **Games** — automatically detected installations, supported mod directories and per-game scan status.
4. **Downloads** — active, queued, installed and failed items with retry and reveal-folder actions.
5. **Activity** — verification, discovery and installation events with useful error details.
6. **Settings** — account/device connection, server, polling, appearance, notifications and manual paths.

The first-run experience is a guided setup sheet, not a terminal prompt:

1. Welcome to ModPlatform Companion.
2. Scan for supported games.
3. Connect the device using a token or a browser handoff.
4. Confirm detected folders and finish.

## Core workflows

### Discover and install

The user searches or browses mods, opens a detail view, chooses a compatible version, and presses **Install**. The app resolves the target game automatically, downloads into a temporary `.part` file, verifies SHA-256, atomically moves the file into the approved mod directory, and reports each state visibly.

### Phone-to-PC handoff

The device queue remains available exactly as it is today. A mod sent from the website or PWA appears in Downloads with a clear “Sent from phone” source label. The app installs it using the same verification and path-safety rules as an in-app download.

### Missing game path

Automatic discovery is always attempted first. If it fails, the app explains what it searched and offers **Choose folder**, **Rescan**, and **Skip this game**. The chosen folder is stored per game and can be edited later in Games or Settings.

## UI quality bar

- Every screen has a clear primary action and a useful empty state.
- Loading states use skeleton rows or progress indicators, never a frozen window.
- Errors include cause, impact and the next action; raw technical details are expandable.
- Install buttons show compatibility and destination before work starts.
- Destructive actions require confirmation and explain what is removed.
- Keyboard navigation, visible focus, readable contrast and reduced-motion behavior are required.
- The app remains useful when the server is temporarily unavailable: local detected games, installed history and queued work remain visible.

## Rust architecture

```text
companion-rs/
  src/
    main.rs             window bootstrap and app lifecycle
    app.rs              screen state, navigation and command dispatch
    api.rs              ModPlatform API client and auth
    models.rs           catalog, queue, game and activity models
    discovery.rs        Steam/Minecraft and configurable path discovery
    installer.rs        download, hash verification and atomic install
    persistence.rs      config, remembered paths and local activity
    theme.rs            Obsidian Signal tokens and reusable widgets
```

The UI layer must never perform network or filesystem work directly on the paint/update path. Long-running operations run through worker channels and return typed events to the UI. The installer remains usable in `--once`/service mode for existing automation, while the normal product entry point opens the desktop UI.

## Release acceptance criteria

- Windows x64 and Linux x64 both open the same polished desktop UI.
- First launch does not require a terminal or manually entering a game path.
- At least one real catalog search and mod detail view work against production API data.
- An authenticated user can install a direct-file mod from the app.
- A queue item sent from the website is installed and acknowledged.
- SHA-256 mismatch, unavailable game, unavailable server and revoked token each have deliberate UI states.
- No downloaded file is executed; writes remain restricted to configured mod folders.
- The app can be closed and reopened without losing configuration or visible installation history.
