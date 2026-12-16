# ModPlatform handoff briefing for the next AI

## User goal

Continue the ModPlatform work in `/home/skinvaults/JarvisProjects/modplatform` and the duplicate source in `/home/skinvaults/JarvisProjects/modplatform-extra/repo`.

The user wants:

1. A native Rust companion application instead of the old Node `.mjs` companion.
2. Windows x64 and Linux x64 downloadable binaries.
3. Automatic game discovery; users should not manually enter a game folder for every game.
4. A polished iPhone PWA with correct app icons, safe-area handling and an iOS 26/27 top-status-bar workaround.
5. The iPhone Share preview on the homepage must use the ModPlatform logo, not a large Open Graph thumbnail.
6. Creator payout-account setup must be easy to find and work through Stripe Connect.

## Repositories and deployment

- Main repository: `https://github.com/soccervortex/modplatform.git`
- Local main source: `/home/skinvaults/JarvisProjects/modplatform`
- Duplicate source: `/home/skinvaults/JarvisProjects/modplatform-extra/repo`
- Live site: `https://modplatform.stratahost.xyz`
- StrataHost app name: `modplatform`
- StrataHost app id: `20`
- Live deployment at handoff: deployment `152`, status `running`.
- The live app is deployed from GitHub `main`.
- SSH alias exists as `stratahost-vps`; do not print environment values or secrets.

## Completed and already live

The following changes were committed and pushed:

- Commit `2d25e656`: native Rust companion foundation, iOS PWA work, payout visibility and deployment workflow.
- Commit `cc59d134`: homepage share preview fix.

The live site was verified after deployment:

- `/api/v1/health` returns `{"ok":true,"database":"postgres","uploadsWritable":true}`.
- Live homepage includes `viewport-fit=cover`.
- Live homepage includes `apple-mobile-web-app-status-bar-style=default`.
- Live homepage includes the `pwa-header` class.
- Live homepage now emits:

  ```text
  og:image = https://modplatform.stratahost.xyz/icons/icon-512.png
  ```

- Mod pages intentionally retain their own mod/gallery thumbnails. Do not remove or replace the `openGraph.images` logic in `src/app/mods/[slug]/page.tsx`.
- The old `src/app/opengraph-image.png` was moved out of `src/app`; the source copy is now `docs/opengraph-image-original.png` so Next does not treat it as file-based metadata.
- iOS PWA metadata and safe-area behavior are documented in `docs/IOS-PWA.md`.
- The live old `/opengraph-image.png` may still return a cached 200, but it is no longer referenced by the homepage metadata. Verify the HTML `og:image`, not only the old cached URL.

## iOS/PWA implementation

Relevant files:

- `src/app/manifest.ts`
- `src/app/layout.tsx`
- `src/app/globals.css`
- `docs/IOS-PWA.md`

Implemented:

- `viewportFit: "cover"`
- `colorScheme: "dark"`
- `appleWebApp: { capable: true, title: "ModPlatform", statusBarStyle: "default" }`
- PWA manifest `id`, `scope`, `orientation` and icons.
- `.pwa-header` has a solid edge color and no outer `backdrop-filter`.
- Standalone mode uses `env(safe-area-inset-top)` and `env(safe-area-inset-bottom)`.
- `100dvh` has a `100vh` fallback.

The reason for the workaround is the iOS 26/27/WebKit status-bar blur behavior. The system blur cannot be fully disabled from a web app; the robust workaround is a solid sampling edge, no blur on the outer fixed/sticky edge, and correct safe-area padding.

## Native Rust companion

Rust crate:

```text
companion-rs/Cargo.toml
companion-rs/src/main.rs
```

The client uses the existing API:

- `GET /api/v1/sync/queue`
- `POST /api/v1/sync/queue/:id`

Features:

- Device token authentication.
- SHA-256 verification.
- Atomic `.part` file writes.
- Never executes downloaded files.
- Minecraft discovery at `.minecraft/mods`.
- Steam library detection via `libraryfolders.vdf`.
- Common Steam mod folders: `BepInEx/plugins`, `Mods`, `mods`, `plugins`.
- Failed automatic discovery leaves a queue failure instead of writing to an unsafe path.

The old Node companion source remains as a legacy fallback under `companion/`, but the intended product is the Rust binary.

## Important unfinished binary work

The live route `/companion/download` was previously a 404 because no compiled binary was included in the deployment.

There are currently uncommitted local changes for multi-platform downloads:

- `src/app/companion/download/route.ts` now accepts `?platform=windows` or `?platform=linux`.
- `src/app/companion/page.tsx` now shows Windows and Linux download buttons.
- `.github/workflows/companion-windows.yml` was modified to build and upload Windows x64 and Linux x64 artifacts.
- `public/downloads/` was created but the Linux binary build was interrupted before completion.

Do not reset these changes. Finish them, test them, commit them, push `main`, and redeploy.

Desired files:

```text
public/downloads/modplatform-companion.exe
public/downloads/modplatform-companion-linux-x64
```

The route looks for those files first. It also supports:

```text
MODPLATFORM_COMPANION_BINARY
MODPLATFORM_COMPANION_LINUX_BINARY
```

The existing GitHub workflow is the reliable way to produce the Windows binary:

```text
GitHub → Actions → Build ModPlatform Companion → Run workflow
```

The local Linux machine has Rust and the Windows target, but the available MinGW `dlltool`/assembler combination failed while linking `windows-sys`. Use the GitHub Windows runner for Windows. Linux can be built locally or in the workflow.

After the binaries are in the deployed source, verify:

```bash
curl -I 'https://modplatform.stratahost.xyz/companion/download?platform=windows'
curl -I 'https://modplatform.stratahost.xyz/companion/download?platform=linux'
```

Expected responses are `200` with attachment filenames:

```text
modplatform-companion.exe
modplatform-companion-linux-x64
```

## Payout flow

User-facing path:

```text
https://modplatform.stratahost.xyz/settings#payouts
```

Relevant files:

- `src/app/settings/page.tsx`
- `src/components/PayoutCard.tsx`
- `src/components/UserMenu.tsx`
- `src/app/dashboard/page.tsx`
- `src/app/api/v1/connect/route.ts`
- `src/lib/connect.ts`
- `docs/PAYOUTS.md`

The payout card is visible in Settings. It starts Stripe Express onboarding, where Stripe collects identity and bank details. `connectEnabled()` was changed to require only `STRIPE_SECRET_KEY`; Plus checkout remains separately gated by its own Stripe variables.

The user must first complete Stripe Connect onboarding. Actual creator transfers are monthly/admin-operated and require the account to be `payouts_enabled` and `details_submitted` and the balance to pass `MIN_PAYOUT_CENTS`.

Never expose or commit Stripe keys, database URLs, Resend keys, SSH keys, API tokens or session tokens.

## Verification checklist before final handoff

1. Run `./node_modules/.bin/tsc --noEmit --incremental false`.
2. Build Linux x64 companion.
3. Obtain Windows x64 companion from GitHub Actions.
4. Add binaries to `public/downloads/` or configure the two binary environment variables.
5. Commit and push.
6. Wait for StrataHost deployment to reach `running`.
7. Verify `/api/v1/health`.
8. Verify both companion download URLs return `200`.
9. Verify homepage HTML has `og:image` pointing to `/icons/icon-512.png`.
10. Verify the iPhone app after deleting and reinstalling the old Home Screen copy.
11. Verify mod detail pages still use their own thumbnails.
12. Verify `/settings#payouts` while authenticated.
