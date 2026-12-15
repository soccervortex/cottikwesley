# Persistent storage on StrataHost

`DATA_DIR` (see `src/lib/db.ts`) holds the SQLite database (accounts, favorites, claims, comments) and `files/` (uploads). It defaults to `./.data` inside the app folder, which is replaced on every redeploy. Without a setting, accounts and uploads are lost on redeploy.

Needed: a directory outside the deploy folder that survives redeploys and is writable by the app user, for example `/home/<user>/modplatform-data`, then set the environment variable `DATA_DIR` to that absolute path in the StrataHost panel. Size it for uploads plus the database and back it up. Not set by us; this needs the host panel.
