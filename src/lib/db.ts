import { Database } from "./sqlite";
import fs from "node:fs";
import path from "node:path";
import { loadCatalog } from "./catalog";

/** All persistent data (database and uploaded files) lives under DATA_DIR. Default: ./.data */
export const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), ".data"));
export const FILES_DIR = path.join(DATA_DIR, "files");
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");

export const CATEGORIES = ["Gameplay", "Graphics", "Audio", "Utility", "Content", "Library"] as const;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE, email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL, bio TEXT NOT NULL DEFAULT '', role TEXT NOT NULL DEFAULT 'user',
  plan TEXT NOT NULL DEFAULT 'free', banned INTEGER NOT NULL DEFAULT 0, is_seed INTEGER NOT NULL DEFAULT 0,
  hue INTEGER NOT NULL DEFAULT 250, created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS games(slug TEXT PRIMARY KEY, name TEXT NOT NULL, tagline TEXT NOT NULL, genre TEXT NOT NULL,
  hue INTEGER NOT NULL, loaders TEXT NOT NULL, versions TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS mods(
  id INTEGER PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, summary TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '', category TEXT NOT NULL, game_slug TEXT NOT NULL REFERENCES games(slug),
  author_id INTEGER NOT NULL REFERENCES users(id), license TEXT NOT NULL DEFAULT 'MIT',
  source_url TEXT NOT NULL DEFAULT '', issues_url TEXT NOT NULL DEFAULT '', icon_file TEXT,
  premium INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'pending', reject_reason TEXT NOT NULL DEFAULT '',
  is_seed INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE INDEX IF NOT EXISTS mods_game ON mods(game_slug, status);
CREATE INDEX IF NOT EXISTS mods_author ON mods(author_id);
CREATE TABLE IF NOT EXISTS versions(
  id INTEGER PRIMARY KEY, mod_id INTEGER NOT NULL REFERENCES mods(id) ON DELETE CASCADE, version TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'release', game_versions TEXT NOT NULL DEFAULT '[]', loaders TEXT NOT NULL DEFAULT '[]',
  changelog TEXT NOT NULL DEFAULT '', file_path TEXT, file_name TEXT NOT NULL, size INTEGER NOT NULL DEFAULT 0,
  sha256 TEXT NOT NULL DEFAULT '', downloads INTEGER NOT NULL DEFAULT 0, scan TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')), UNIQUE(mod_id, version));
CREATE TABLE IF NOT EXISTS download_stats(mod_id INTEGER NOT NULL REFERENCES mods(id) ON DELETE CASCADE, day TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(mod_id, day));
CREATE TABLE IF NOT EXISTS dl_seen(key TEXT PRIMARY KEY, ts INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS follows(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mod_id INTEGER NOT NULL REFERENCES mods(id) ON DELETE CASCADE, created_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY(user_id, mod_id));
CREATE TABLE IF NOT EXISTS favorites(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mod_id INTEGER NOT NULL REFERENCES mods(id) ON DELETE CASCADE, created_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY(user_id, mod_id));
CREATE TABLE IF NOT EXISTS creator_follows(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  creator_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY(user_id, creator_id));
CREATE TABLE IF NOT EXISTS ratings(user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mod_id INTEGER NOT NULL REFERENCES mods(id) ON DELETE CASCADE, stars INTEGER NOT NULL, PRIMARY KEY(user_id, mod_id));
CREATE TABLE IF NOT EXISTS comments(id INTEGER PRIMARY KEY, mod_id INTEGER NOT NULL REFERENCES mods(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id), body TEXT NOT NULL, hidden INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE INDEX IF NOT EXISTS comments_mod ON comments(mod_id);
CREATE TABLE IF NOT EXISTS reports(id INTEGER PRIMARY KEY, target_type TEXT NOT NULL, target_id INTEGER NOT NULL,
  reporter_id INTEGER REFERENCES users(id), reason TEXT NOT NULL, details TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open', created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS uploads(id TEXT PRIMARY KEY, user_id INTEGER, file_name TEXT NOT NULL, size INTEGER NOT NULL,
  sha256 TEXT NOT NULL, path TEXT NOT NULL, scan TEXT NOT NULL DEFAULT '', used INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS subscriptions(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL, stripe_customer TEXT, stripe_subscription TEXT, updated_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS payouts(id INTEGER PRIMARY KEY, creator_id INTEGER NOT NULL REFERENCES users(id),
  period TEXT NOT NULL, cents INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS waitlist(email TEXT PRIMARY KEY COLLATE NOCASE, created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS auth_tokens(token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL, expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL DEFAULT (unixepoch()));
CREATE TABLE IF NOT EXISTS mod_images(id INTEGER PRIMARY KEY, mod_id INTEGER NOT NULL REFERENCES mods(id) ON DELETE CASCADE,
  file TEXT NOT NULL UNIQUE, width INTEGER NOT NULL, height INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS mod_deps(mod_id INTEGER NOT NULL REFERENCES mods(id) ON DELETE CASCADE,
  dep_id INTEGER NOT NULL REFERENCES mods(id) ON DELETE CASCADE, kind TEXT NOT NULL DEFAULT 'required', PRIMARY KEY(mod_id, dep_id));
CREATE TABLE IF NOT EXISTS takedowns(id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, kind TEXT NOT NULL,
  url TEXT NOT NULL, details TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS claims(id INTEGER PRIMARY KEY, mod_id INTEGER NOT NULL REFERENCES mods(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'started', method TEXT NOT NULL DEFAULT '', proof TEXT NOT NULL DEFAULT '', admin_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')), verified_at TEXT, decided_at TEXT);
CREATE TABLE IF NOT EXISTS claim_objections(id INTEGER PRIMARY KEY, claim_id INTEGER NOT NULL REFERENCES claims(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS legacy_jobs(id TEXT PRIMARY KEY, slug TEXT NOT NULL, device TEXT NOT NULL, action TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'pending');
`;

/** Additive migrations for databases created before the real catalog existed. */
function migrate(d: Database) {
  const add = (table: string, col: string, def: string) => { const cols = d.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]; if (!cols.some((c) => c.name === col)) d.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`); };
  for (const [c, def] of [["icon", "TEXT"], ["banner", "TEXT"], ["credit", "TEXT NOT NULL DEFAULT ''"], ["official_url", "TEXT NOT NULL DEFAULT ''"]]) add("games", c, def);
  for (const [c, def] of [["icon_url", "TEXT"], ["gallery", "TEXT NOT NULL DEFAULT '[]'"], ["tags", "TEXT NOT NULL DEFAULT '[]'"], ["origin", "TEXT"], ["origin_id", "TEXT"], ["origin_url", "TEXT NOT NULL DEFAULT ''"], ["origin_author", "TEXT NOT NULL DEFAULT ''"], ["origin_author_url", "TEXT NOT NULL DEFAULT ''"], ["origin_downloads", "INTEGER NOT NULL DEFAULT 0"], ["origin_followers", "INTEGER NOT NULL DEFAULT 0"]]) add("mods", c, def);
  for (const [c, def] of [["external_url", "TEXT"], ["source_downloads", "INTEGER NOT NULL DEFAULT 0"]]) add("versions", c, def);
  for (const [c, def] of [["avatar_url", "TEXT"], ["external_url", "TEXT NOT NULL DEFAULT ''"], ["external_key", "TEXT"], ["imported", "INTEGER NOT NULL DEFAULT 0"]]) add("users", c, def);
  for (const [c, def] of [["email_verified", "INTEGER NOT NULL DEFAULT 0"], ["stripe_account", "TEXT"], ["connect_ready", "INTEGER NOT NULL DEFAULT 0"]]) add("users", c, def);
  add("payouts", "transfer_id", "TEXT");
  add("mods", "claimed", "INTEGER NOT NULL DEFAULT 0");
  d.exec("CREATE UNIQUE INDEX IF NOT EXISTS payouts_period ON payouts(creator_id, period);");
  d.exec("CREATE UNIQUE INDEX IF NOT EXISTS mods_origin ON mods(origin, origin_id) WHERE origin IS NOT NULL; CREATE UNIQUE INDEX IF NOT EXISTS users_ext ON users(external_key) WHERE external_key IS NOT NULL;");
}

type G = { __db?: Database };
const g = globalThis as unknown as G;

function open(): Database {
  if (process.env.NODE_ENV === "production" && !process.env.DATA_DIR) console.warn(`[modplatform] WARNING: DATA_DIR is not set. Using ${DATA_DIR}. Unless that folder is a persistent volume, accounts and uploads are lost on redeploy.`);
  else console.log(`[modplatform] data dir: ${DATA_DIR}`);
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(FILES_DIR, { recursive: true });
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const d = new Database(path.join(DATA_DIR, "modplatform.db"));
  d.pragma("journal_mode = WAL");
  d.pragma("foreign_keys = ON");
  d.pragma("busy_timeout = 5000");
  d.exec(SCHEMA);
  migrate(d);
  loadCatalog(d);
  return d;
}

export const db = (): Database => (g.__db ??= open());
