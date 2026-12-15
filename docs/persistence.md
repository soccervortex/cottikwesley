# Persistence on StrataHost

All structured data (accounts, sessions, favorites, claims, comments, ratings, sync queue, catalog) is stored in PostgreSQL through `DATABASE_URL`. A redeploy does not touch it. Schema and catalog are applied automatically at startup (`src/lib/db.ts`, `src/lib/catalog.ts`), both idempotent and guarded by Postgres advisory locks so two instances do not race.

Still on disk: files uploaded by creators (mod archives, icons, gallery images) live under `DATA_DIR` (default `./.data`, folders `uploads/` and `files/`). The app does not warn about it any more, but uploads are lost on redeploy unless `DATA_DIR` points to a persistent folder. Until then, imported catalog mods are unaffected (they link to the original download). Moving uploads to object storage is an open item.

Without `DATABASE_URL` (local development only) the app uses an embedded PostgreSQL (PGlite) in `DATA_DIR/pgdata`.
