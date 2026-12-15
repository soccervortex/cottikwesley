# ModPlatform

A game mod platform: accounts, uploads with versions and loaders, server side search, downloads with real counters, follows, comments, ratings, reports, a creator dashboard, moderation, and a Plus plan (payments prepared, off until Stripe keys are set). Next.js 14, Tailwind, SQLite (better-sqlite3).

## Run
```
npm install
npm run dev            # http://localhost:3000
npm run import         # optional: refetch real mods and images from the sources into data/catalog.json and public/media
npm run import:load    # load data/catalog.json into the database (also happens automatically on first start)
npm run build && npm start
```
Requires Node 18.18+ (tested on Node 24). `better-sqlite3` ships prebuilt binaries for common platforms.

## Real catalog
`data/catalog.json` and `public/media` are committed, so a fresh deploy starts with 10 real games and about 250 real mods. The database loads the catalog on start and reloads it when the file changes (sample content from older versions is removed, accounts and site-side counters are kept).
`npm run import [game ...]` rebuilds the catalog. Sources: Modrinth API (Minecraft), uMod JSON search (Rust), Steam Workshop (Garry's Mod, Terraria via tModLoader), the GitHub API with topic searches (Skyrim, Fallout 4, Stardew Valley, Cyberpunk 2077, The Sims 4, Baldur's Gate 3). It needs network, the `gh` CLI logged in, and sends a `modplatform-importer` User-Agent. Every mod keeps its origin link, author and license; the Download button counts on this site and redirects to the original file or page.

## Configuration (see `.env.example`)
- `DATA_DIR`: where `modplatform.db`, uploads and icons are stored. Default `./.data`. On StrataHost point it at a persistent folder so redeploys keep the data.
- `ADMIN_USERNAMES`: comma separated usernames that become admins (access to `/admin`). Register that account first.
- `NEXT_PUBLIC_SITE_URL`: public URL for sitemap and OpenGraph.
- `API_TOKEN`: static bearer token for legacy API clients (upload, moderation, mobile queue). In production it is disabled unless set.
- `CLAMAV_HOST`: optional ClamAV host:port; otherwise only a built in EICAR check runs.
- `STRIPE_SECRET_KEY`, `STRIPE_PRICE_PLUS`, `STRIPE_WEBHOOK_SECRET`: enable Plus checkout and Plus-only mods. Without them everything stays free and the Premium page shows a waitlist.
- `INSECURE_COOKIES=1`: only if you serve production over plain http (session cookies are `Secure` in production otherwise).

## API (`/api/v1`)
Public: `GET /mods`, `GET /mods/:slug`, `GET /search` (params `q, game, category, loader, version, sort, page|offset, limit`), `GET /games`, `GET /download?slug=&version=`.
Session or bearer token: `POST /mods`, `PATCH|DELETE /mods/:slug`, `POST /mods/:slug/versions`, `POST /mods/:slug/icon`, `POST /mods/:slug/interact` (follow, favorite, rate), `POST /mods/:slug/comments`, `POST /reports`, `POST /creators/:name/follow`, `POST /upload` (chunked: `?id&index&total`, then `?id&complete=1&draft=1&filename=`; without `draft` it creates a pending mod as before).
Auth: `POST /auth/register|login|logout`, `GET /auth/me`. Staff: `GET|PATCH /moderation`. Legacy: `/mobile/queue`, `/mobile/sync`, `/subscribe`, `/webhooks/github|stripe`.

## Docs
`RESEARCH.md` (competitor notes), `PLAN.md` (features and data model), `DESIGN.md` (visual system).
