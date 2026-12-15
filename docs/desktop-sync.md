# Desktop sync (design)

Goal: a user adds a mod on their phone, and the PC client downloads and installs it by itself the next time the PC starts. Status: design only, no client yet.

## Building blocks that already exist

- Accounts and sessions (`users`, `mp_session`).
- Saved mods (`favorites` table, shown on `/library`).
- Download endpoint `/api/v1/download` with file checks.

## New data

Table `sync_queue`:

| column | meaning |
|---|---|
| id | integer primary key |
| user_id | owner |
| mod_id, version_id | what to install (version null means latest) |
| device_id | target device, null means any desktop |
| status | `queued`, `delivered`, `done`, `failed`, `cancelled` |
| error | short reason when failed |
| created_at, updated_at | timestamps |

Table `devices`: id, user_id, name, kind (`desktop`, `mobile`), token_hash, last_seen. Unique on (user_id, mod_id, device_id) for open items, so a double tap adds nothing.

## API (all under /api/v1/sync, JSON)

- `POST /queue` (session cookie): `{ slug, device_id? }` adds an item. Used by the mobile site, button "Send to PC".
- `GET /queue` (device token): returns open items with download URL, sha256, size, game and install hint.
- `POST /queue/:id/ack` (device token): `{ status: "done" | "failed", error? }`.
- `POST /devices` (session cookie): registers a desktop, returns a token once. Only the hash is stored. Tokens can be revoked in settings.

## Client behaviour

1. At PC start (and every 15 minutes while running) call `GET /queue`.
2. For each item: download, verify sha256 and size, install into the game folder it detects, then ack.
3. Failures are acked as `failed` and shown in the client and on the website. The user can retry.
4. The client never runs the mod file. It only copies or unpacks it into the mod folder of the right game.

## Security

- Device tokens are scoped to the queue and download only, rate limited, revocable.
- Install paths are chosen by the client from a fixed list per game, never from server input. Reject zip entries that escape the target (same zip slip check as `filecheck.ts`).
- Premium or paid mods are only delivered when the account owns them. Stripe stays off until payments are enabled.

## Open points

- Which games the first client supports (suggest Minecraft with Fabric and Modrinth style jars first).
- Windows autostart versus a scheduled task.
- Push (websocket) so a running PC picks items up at once. Polling is enough for v1.
