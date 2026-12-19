# ModPlatform Companion (Tauri)

Lightweight replacement for the egui companion in `companion-rs`. Goal: a small tray-friendly app (Tauri uses the system webview, no bundled Chromium) that finds your games, keeps mods in isolated profiles and installs mods plus their dependencies in one click.

## Layout

| Path | What |
|---|---|
| `core/` (`mp-core`) | Pure Rust, no UI crates. Game detection and the profile store. Fully unit tested. |
| `src-tauri/` | Tauri 2 shell. Thin commands that call `mp-core`. |
| `ui/` | Plain HTML and JS, no bundler (keeps memory and build time low). |

## What works now

- **Game detection**: Steam (all libraries from `libraryfolders.vdf`, `appmanifest_*.acf`) and Epic (`*.item` manifests) for R.E.P.O., PEAK, Lethal Company, Hollow Knight: Silksong and Palworld. The table is `KNOWN` in `core/src/games.rs`. Overrides: `MODPLATFORM_STEAM_PATH`, `MODPLATFORM_EPIC_MANIFESTS`.
- **Isolated profiles**: `<data>/profiles/<game>/<id>/{profile.json, mods/}`. Each profile has its own files. Activating a profile copies its mods into `<game>/<mod dir>/modplatform/` and removes only the files this app placed before (tracked in `.modplatform-active.json`); files you put there yourself are never touched. Names are validated against path traversal. Data folder: `MODPLATFORM_HOME`, else `%APPDATA%\ModPlatform Companion` or `~/.local/share/modplatform-companion`.
- Tauri commands: `detect_games`, `list_profiles`, `create_profile`, `delete_profile`, `activate_profile`, with a minimal UI.

## Not built yet (next steps, in order)

1. **Account link**: reuse the device-token flow of `companion-rs` (`/api/v1/connect`, `mpd_` tokens). Store the token in the OS keychain.
2. **One-click install**: call `GET /api/v1/resolve?slug=&loader=&gv=&installed=` for the plan, then `GET /api/v1/download?slug=&version=` per item (or `bundle=1` for a single ZIP). Verify `X-Checksum-Sha256` before `Store::add_mod`. Needs an HTTP client crate (for example `ureq` with rustls, small) and `sha2`.
3. **Loader setup**: install BepInEx (Thunderstore pack) into a game when the loader folder is missing. Palworld (UE4SS) needs its own installer step.
4. **Automatic updates** (Plus): poll `GET /api/v1/updates?installed=slug:ver,...` (accepts the device token) and offer or apply updates per profile. Cloud modpacks: `GET/POST /api/v1/modpacks`.
5. Tray icon, autostart and start-minimised (see `companion-rs/src/autostart.rs`), signed installers, updater plugin.
6. Minecraft detection (launcher profiles) once Fabric/Forge install flows exist.

## Build and test

```
cargo test -p mp-core          # works everywhere, no system libraries needed
cd src-tauri && cargo tauri dev # needs the Tauri prerequisites (WebView2 on Windows, webkit2gtk-4.1 on Linux)
cargo tauri build               # NSIS installer, deb, AppImage; add icons first (cargo tauri icon)
```

`cargo tauri` comes from `cargo install tauri-cli --version "^2"`. The shell has not been compiled in CI yet: first run `cargo tauri icon <png>` to create the icon set, then build.
