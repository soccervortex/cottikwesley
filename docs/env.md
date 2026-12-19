# Environment variables

Names only. Never commit values. Set them in the StrataHost panel for the `modplatform` server.

## Required
- `DATABASE_URL` (already set by the owner, points to `modplatform-db`)
- `NEXT_PUBLIC_SITE_URL`
- `ADMIN_USERNAMES`

## Recommended
- `DATA_DIR` (persistent folder for uploaded files, see `docs/persistence.md`)
- `MAIL_FROM` and `RESEND_API_KEY` (or `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`)
- `CONTACT_EMAIL`

## Optional
- `API_TOKEN` (legacy bearer API, disabled in production when unset)
- `CLAMAV_HOST`, `CLAMAV_REQUIRED`
- `GITHUB_WEBHOOK_SECRET`
- `MIN_PAYOUT_CENTS`
- `INSECURE_COOKIES` (only for plain http)
- `IMG_CONC` (only used by the import scripts)
- `FACTORIO_USERNAME`, `FACTORIO_TOKEN` (a free factorio.com account's own API credentials, from its profile page; lets the companion install mods from the Factorio mod portal. Unset: those mods fall back to "download it yourself")

## Payments (the owner's own keys, keep unset until he provides them)
- `STRIPE_SECRET_KEY`
- `STRIPE_PRICE_PLUS`
- `STRIPE_WEBHOOK_SECRET`

## Set by the platform, do not set
- `NODE_ENV`, `NEXT_PHASE`, `NEXT_RUNTIME`

## What the owner still has to set in StrataHost
1. `ADMIN_USERNAMES` (a username to register first) and `NEXT_PUBLIC_SITE_URL` if not set yet.
2. A mail provider (`RESEND_API_KEY` or SMTP) so confirmation and reset mails go out.
3. `DATA_DIR` pointing to persistent storage if creators should be able to upload files.
4. The three Stripe variables only when payments are switched on.

## Overhaul additions
- `COOKIE_DOMAIN`, `LEGACY_HOSTS`, `CORS_ORIGINS`: domain migration (see MIGRATIE-DOMEIN.md)
- `STATS_MIN_MODS`, `STATS_MIN_DOWNLOADS`, `STATS_MIN_CREATORS`: public counters stay hidden below these numbers
- `VIRUSTOTAL_API_KEY`: optional, enables VirusTotal in the upload scan (without it: static checks and ClamAV only)
- `PLUS_CDN_URL`: optional CDN origin for Plus downloads (a CDN that pulls from this site)
- `BOUNTY_FEE_PERCENT` (default 10), `MIN_PAYOUT_CENTS`, `ADS_ENABLED`
- `SKIP_PURGE_IMPORTED=1`: skip the one time removal of imported content (leave unset)

