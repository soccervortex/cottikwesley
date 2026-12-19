# ModPlatform

A game mod platform: accounts, uploads with versions and loaders, server side search, downloads with real counters, follows, comments, ratings, reports, a creator dashboard, moderation, and a Plus plan (payments prepared, off until Stripe keys are set). Next.js 14, Tailwind, SQLite (built-in node:sqlite).

## Run
```
npm install
npm run dev            # http://localhost:3000
npm test               # unit tests
npm run smoke          # end to end smoke test on a temp database
npm run build && npm start
```
Requires Node 20+. The database is PostgreSQL (`DATABASE_URL`). Without `DATABASE_URL` the app falls back to an embedded local PostgreSQL (PGlite, development only, stored in `DATA_DIR/pgdata`). See `docs/env.md`.

## Content policy
The platform lists only mods uploaded by their creators (see the Early Creator Program at `/early-creators`). Scraped or imported catalogs were removed; the old export is kept outside the repository. Games are seeded from `src/lib/bootstrap.ts`. On first start an existing database is cleaned once (`purgeImported`), with a JSON backup in `DATA_DIR/backups`.

## Deploying on StrataHost
I could not find a StrataHost Dockerfile, volume list or panel docs in this repository or on this machine, so the following is **not verified against StrataHost** and must be checked in the StrataHost panel:
1. Set `DATABASE_URL` (PostgreSQL connection string, the StrataHost `modplatform-db` server). Accounts, favorites, claims, comments and the sync queue live there and survive redeploys. Tables are created automatically and idempotently at startup.
2. Games are seeded from code at startup. Uploads are scanned in the background (see `docs/SECURITY-SCANNING.md`).
3. Set the env vars in `docs/env.md` in the panel (never commit them). Start command: `npm run build && npm start` (or `next start -p $PORT`).
4. After deploying open `/api/v1/health`: `{"ok":true,"database":"postgres","catalogMods":0,...}`.
5. Domain: set `NEXT_PUBLIC_SITE_URL` (also as build arg). Moving to a new domain: `MIGRATIE-DOMEIN.md`.
6. Put the site behind HTTPS; the session cookie is `Secure` in production and HSTS is sent. Rate limits use the last `X-Forwarded-For` entry, so the app must sit behind exactly one trusted reverse proxy.

### Environment variables
| Variable | Needed | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | **yes** | PostgreSQL connection string |
| `DATA_DIR` | for uploads | Persistent folder for uploaded mod files and icons (the database is no longer stored there) |
| `NEXT_PUBLIC_SITE_URL` | **yes** | `https://modplatform.stratahost.xyz`: links in emails, sitemap, OpenGraph |
| `ADMIN_USERNAMES` | **yes** | Usernames that become admin (register them first) |
| `API_TOKEN` | no | Legacy bearer token API; disabled in production when unset |
| `RESEND_API_KEY` + `MAIL_FROM` | recommended | Sends confirmation and reset mail through Resend |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | alternative | Plain SMTP instead of Resend (only tested against a local fake server) |
| `CONTACT_EMAIL` | recommended | Receives takedown requests by mail |
| `CLAMAV_HOST`, `CLAMAV_REQUIRED` | optional | `host:3310` of a ClamAV daemon; `CLAMAV_REQUIRED=1` refuses uploads if it is down |
| `STRIPE_SECRET_KEY` | optional | Switches on Stripe Connect onboarding and payouts |
| `STRIPE_PRICE_PLUS`, `STRIPE_WEBHOOK_SECRET` | optional | Plus checkout and webhooks (also send `account.updated` for Connect) |
| `MIN_PAYOUT_CENTS` | optional | Minimum payout, default 1000 |
| `INSECURE_COOKIES=1` | no | Only for plain http |

Without a mail provider the site still works: confirmation and reset links are printed in the server log (`[mail] ...`), and email confirmation is not enforced. With a provider, new users must confirm their email before uploading. `/admin` shows warnings for every missing setting (scanner, mail, Stripe, DATA_DIR).

## Accounts and security
Password reset and email confirmation use single use tokens (hashed in the database; reset valid 1 hour, confirmation 48 hours). A reset logs out all sessions. Rate limits (in memory, per process): login per IP and per account, registration, reset, confirmation, uploads, gallery, comments, reports, takedowns. All state changing `/api/*` requests with cookies must come from the same origin (middleware). Security headers: CSP, HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy.

## Uploads
Allowed types are an allowlist (zip, jar, 7z, rar, dll, asi, pak, esp, and other mod formats; see `src/lib/filecheck.ts`), at most 200 MB. The server checks magic bytes for zip/7z/rar, refuses zip entries with `..` or absolute paths, refuses Windows executables that are not `.dll`/`.asi`, verifies the SHA-256 the browser sends, stores the file as `uploads/<id>/final.bin` (the user file name is only metadata) and scans it. ClamAV runs when `CLAMAV_HOST` is set; otherwise only the EICAR test string is caught and the admin page shows a warning. Gallery images (up to 8 per mod) are decoded with sharp, resized to 1920 px, stripped and stored as WebP.

## Sources, licenses, takedowns
Every imported mod shows author, license and a link to the original page (`npm run check` fails if one is missing). `/dmca` is a takedown form that lands in `/admin` (and by mail to `CONTACT_EMAIL`). `/terms` and `/privacy` are drafts that need legal review and the operator's details before launch.

## Checks
`npm run lint` (tsc), `npm run build`, `npm run check` (sources, catalog reload keeps user data, file checks, tokens).

## Configuration (see `.env.example`)
- `STRIPE_SECRET_KEY`, `STRIPE_PRICE_PLUS`, `STRIPE_WEBHOOK_SECRET`: Plus checkout and Plus-only mods. `STRIPE_SECRET_KEY` alone also enables Connect onboarding (settings page) and the admin payout API (`POST /api/v1/admin/payouts` with `{period, poolCents}` then `{run:true}`). **The Stripe code has not been run against Stripe**: try it in test mode first.

## API (`/api/v1`)
Public: `GET /mods`, `GET /mods/:slug`, `GET /search` (params `q, game, category, loader, version, sort, page|offset, limit`), `GET /games`, `GET /download?slug=&version=`.
Session or bearer token: `POST /mods`, `PATCH|DELETE /mods/:slug`, `POST /mods/:slug/versions`, `POST /mods/:slug/icon`, `POST /mods/:slug/interact` (follow, favorite, rate), `POST /mods/:slug/comments`, `POST /reports`, `POST /creators/:name/follow`, `POST /upload` (chunked: `?id&index&total`, then `?id&complete=1&draft=1&filename=`; without `draft` it creates a pending mod as before).
Auth: `POST /auth/register|login|logout|forgot|reset|verify|resend`, `GET /auth/me`. Also `POST|DELETE /mods/:slug/gallery|dependencies`, `GET|POST /connect`, `POST /takedown`, `GET /health`. Staff: `GET|PATCH /moderation`. Legacy: `/mobile/queue`, `/mobile/sync`, `/subscribe`, `/webhooks/github|stripe`.

## Docs
`RESEARCH.md` (competitor notes), `PLAN.md` (features and data model), `DESIGN.md` (visual system).


## Overhaul docs
`ROADMAP-OVERHAUL.md` (tasks and status), `MIGRATIE-DOMEIN.md`, `docs/MONETIZATION-SETUP.md` (Stripe, tips, bounties), `docs/SECURITY-SCANNING.md`, `companion-tauri/README.md`.

## Payouts and claims
- Stripe Connect Express payouts: see `docs/PAYOUTS.md`. All payment code stays off until `STRIPE_SECRET_KEY`, `STRIPE_PRICE_PLUS` and `STRIPE_WEBHOOK_SECRET` are all set.
- Claiming imported mods: see `docs/CLAIMS.md`.
