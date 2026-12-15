# ModPlatform

A game mod platform: accounts, uploads with versions and loaders, server side search, downloads with real counters, follows, comments, ratings, reports, a creator dashboard, moderation, and a Plus plan (payments prepared, off until Stripe keys are set). Next.js 14, Tailwind, SQLite (better-sqlite3).

## Run
```
npm install
npm run dev            # http://localhost:3000
npm run seed           # optional: sample games content, flagged as Sample (add -- --reset to remove it first)
npm run build && npm start
```
Requires Node 18.18+ (tested on Node 24). `better-sqlite3` ships prebuilt binaries for common platforms.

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
