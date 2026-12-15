# PLAN.md

Built from RESEARCH.md. Order of work and what was done is listed per item.

## Features (in build order)
1. SQLite database (built-in node:sqlite, plain SQL schema in `src/lib/db.ts`), path via `DATA_DIR` (default `./.data`). Replaces the in-memory sample store.
2. Accounts: register, login, logout, scrypt password hashes, hashed session tokens in a cookie, rate limits, Origin check for cookie-authed writes.
3. Catalog: games (loaders, versions), mods, versions (channel, game versions, loaders, changelog, sha256, scan result), icons.
4. Upload: chunked upload (existing `/api/v1/upload` protocol kept), malware scan hook, then create mod and version. First mod is reviewed, later mods of the same creator go live directly.
5. Downloads: real files, per version, counter deduplicated per IP and version per hour, daily stats table.
6. Search and filters on the server: text, game, category, loader, game version, sort (relevance, downloads, trending, updated, newest, followed, rating), pagination. Same parameters in `/api/v1/search` and `/api/v1/mods`.
7. Social: follow and favorite mods, follow creators, 1-5 star ratings, comments, report mods and comments.
8. Creator dashboard: stats, 30 day chart, per mod management, edit, new version, delete, earnings and payout placeholders.
9. Moderation: queue page for staff, report handling, legacy token API still works.
10. Premium: Plus plan page, payout explanation and calculator, Stripe Checkout and webhook code, all disabled until `STRIPE_*` keys exist; waitlist form meanwhile.
11. SEO and a11y: metadata per page, OpenGraph, sitemap, robots, JSON-LD on mods, skip link, labels, focus states, 404 for unknown content.
12. Real catalog importer (`npm run import`): Modrinth, GitHub, uMod and Steam Workshop data with local images.

## Data model
users, sessions, games, mods, versions, download_stats, dl_seen, follows, favorites, creator_follows, ratings, comments, reports, uploads, subscriptions, payouts, waitlist, legacy_jobs (mobile queue). See `SCHEMA` in `src/lib/db.ts`.

## Replaced test data
`store.ts`, `data.ts`, `supabase.ts` and `supabase/schema.sql` are gone. Fake ratings, fake comments and fake file lists are gone; everything on a page comes from the database. Seed rows have `is_seed=1` and show a "Sample" badge.

## Not in scope (next steps)
Password reset by email, email notifications for followed mods, gallery images, dependencies between mods, two factor login, real Stripe Connect onboarding and payout runs, GitHub release import.
