import { db } from "./db";
import type { Game, ModRow, VersionRow } from "./types";

const BASE = `SELECT m.id,m.slug,m.name,m.summary,m.category,m.game_slug,g.name AS game,g.hue,g.icon AS game_icon,g.banner AS game_banner,u.avatar_url,m.icon_url,m.gallery,m.tags,m.origin,m.origin_url,m.origin_author,m.origin_author_url,u.username AS author,m.author_id,
 m.premium,m.status,m.is_seed,m.icon_file,m.license,m.created_at,m.updated_at,m.reject_reason,
 m.downloads_total AS downloads,
 COALESCE((SELECT SUM(count) FROM download_stats WHERE mod_id=m.id AND day>=date('now','-30 day')),0) AS recent,
 (SELECT version FROM versions WHERE mod_id=m.id AND scan_status='clean' ORDER BY id DESC LIMIT 1) AS version,
 (SELECT size FROM versions WHERE mod_id=m.id AND scan_status='clean' ORDER BY id DESC LIMIT 1) AS size,
 (SELECT loaders FROM versions WHERE mod_id=m.id AND scan_status='clean' ORDER BY id DESC LIMIT 1) AS loaders,
 (SELECT game_versions FROM versions WHERE mod_id=m.id AND scan_status='clean' ORDER BY id DESC LIMIT 1) AS game_versions,
 (SELECT COUNT(*) FROM follows WHERE mod_id=m.id) AS followers,
 (SELECT COUNT(*) FROM favorites WHERE mod_id=m.id) AS favorites,
 COALESCE((SELECT AVG(stars) FROM ratings WHERE mod_id=m.id),0) AS rating,
 (SELECT COUNT(*) FROM ratings WHERE mod_id=m.id) AS rating_count
 FROM mods m JOIN games g ON g.slug=m.game_slug JOIN users u ON u.id=m.author_id`;

type Raw = Omit<ModRow, "loaders" | "game_versions" | "gallery" | "tags"> & { loaders: string | null; game_versions: string | null; gallery: string | null; tags: string | null };
const fix = (r: Raw): ModRow => ({ ...r, loaders: JSON.parse(r.loaders || "[]"), game_versions: JSON.parse(r.game_versions || "[]"), gallery: JSON.parse(r.gallery || "[]"), tags: JSON.parse(r.tags || "[]") });

export type Filters = { q?: string; game?: string; category?: string; loader?: string; version?: string; sort?: string; page?: number; per?: number; author?: number; status?: string; premium?: boolean; tag?: string; ids?: number[] };

export async function searchMods(f: Filters = {}): Promise<{ total: number; rows: ModRow[] }> {
  const w: string[] = [], p: unknown[] = [];
  w.push("m.status=?"); p.push(f.status || "approved");
  if (f.q?.trim()) {
    const like = `%${f.q.trim().replace(/[%_\\]/g, (c) => "\\" + c)}%`;
    w.push("(m.name LIKE ? ESCAPE '\\' OR m.summary LIKE ? ESCAPE '\\' OR u.username LIKE ? ESCAPE '\\' OR m.category LIKE ? ESCAPE '\\')"); p.push(like, like, like, like);
  }
  if (f.game) { w.push("m.game_slug=?"); p.push(f.game); }
  if (f.category) { w.push("m.category=? COLLATE NOCASE"); p.push(f.category); }
  if (f.author) { w.push("m.author_id=?"); p.push(f.author); }
  if (f.premium) w.push("m.premium=1");
  if (f.ids) { if (!f.ids.length) return { total: 0, rows: [] }; w.push(`m.id IN (${f.ids.map(() => "?").join(",")})`); p.push(...f.ids); }
  if (f.tag) { w.push("m.tags LIKE ?"); p.push(`%"${f.tag.replace(/[%_"]/g, "")}"%`); }
  if (f.loader) { w.push("EXISTS(SELECT 1 FROM versions v WHERE v.mod_id=m.id AND v.scan_status='clean' AND v.loaders LIKE ?)"); p.push(`%"${f.loader.replace(/[%_"]/g, "")}"%`); }
  if (f.version) { w.push("EXISTS(SELECT 1 FROM versions v WHERE v.mod_id=m.id AND v.scan_status='clean' AND v.game_versions LIKE ?)"); p.push(`%"${f.version.replace(/[%_"]/g, "")}"%`); }
  const where = " WHERE " + w.join(" AND ");
  const q = f.q?.trim().toLowerCase();
  const rel = q ? `CASE WHEN lower(m.name)=? THEN 0 WHEN lower(m.name) LIKE ? THEN 1 ELSE 2 END, ` : "";
  const order = { downloads: "downloads DESC", trending: "recent DESC, downloads DESC", updated: "m.updated_at DESC", newest: "m.created_at DESC", followed: "followers DESC", rating: "rating DESC, rating_count DESC", relevance: "downloads DESC" }[f.sort || (q ? "relevance" : "downloads")] || "downloads DESC";
  const per = Math.min(100, Math.max(1, f.per ?? 24)), page = Math.max(1, f.page ?? 1);
  const total = ((await db().prepare(`SELECT COUNT(*) c FROM mods m${f.q?.trim() ? " JOIN users u ON u.id=m.author_id" : ""}${where}`).get(...p)) as { c: number }).c;
  const ord = (f.sort === "relevance" || (!f.sort && q)) && q ? rel + order : order;
  const args = [...p, ...(ord.startsWith("CASE") ? [q, `${q}%`] : []), per, (page - 1) * per];
  const rows = ((await db().prepare(`${BASE}${where} ORDER BY ${ord}, m.id LIMIT ? OFFSET ?`).all(...args)) as Raw[]).map(fix);
  return { total, rows };
}

export async function modBySlug(slug: string): Promise<ModRow | null> {
  const r = (await db().prepare(`${BASE} WHERE m.slug=?`).get(slug)) as Raw | undefined;
  return r ? fix(r) : null;
}
export async function modById(id: number): Promise<ModRow | null> {
  const r = (await db().prepare(`${BASE} WHERE m.id=?`).get(id)) as Raw | undefined;
  return r ? fix(r) : null;
}
export const modDescription = async (id: number) => ((await db().prepare("SELECT description FROM mods WHERE id=?").get(id)) as { description: string }).description;

type RawV = Omit<VersionRow, "game_versions" | "loaders"> & { game_versions: string; loaders: string };
/** Public view only lists versions whose scan finished clean. Pass all=true for the owner and staff. */
export async function versionsOf(modId: number, all = false): Promise<VersionRow[]> {
  return ((await db().prepare(`SELECT * FROM versions WHERE mod_id=?${all ? "" : " AND scan_status='clean'"} ORDER BY id DESC`).all(modId)) as RawV[]).map((v) => ({ ...v, game_versions: JSON.parse(v.game_versions), loaders: JSON.parse(v.loaders) }));
}

/** Small TTL cache for aggregates that every page shows and that change slowly. */
const cache = new Map<string, { at: number; v: unknown }>();
async function memo<T>(key: string, ttlMs: number, f: () => Promise<T>): Promise<T> {
  const hit = cache.get(key); if (hit && Date.now() - hit.at < ttlMs) return hit.v as T;
  const v = await f(); cache.set(key, { at: Date.now(), v }); return v;
}
export const listGames = (): Promise<(Game & { mods: number; downloads: number })[]> => memo("games", 60_000, async () => {
  const rows = (await db().prepare(`SELECT g.*,COALESCE(s.mods,0) AS mods,COALESCE(s.downloads,0) AS downloads FROM games g
    LEFT JOIN (SELECT m.game_slug,COUNT(DISTINCT m.id) AS mods,SUM(v.downloads) AS downloads FROM mods m LEFT JOIN versions v ON v.mod_id=m.id WHERE m.status='approved' GROUP BY m.game_slug) s ON s.game_slug=g.slug
    WHERE g.status='approved' ORDER BY downloads DESC, g.name`).all()) as (Omit<Game, "loaders" | "versions"> & { loaders: string; versions: string; mods: number; downloads: number })[];
  return rows.map((r) => ({ ...r, loaders: JSON.parse(r.loaders), versions: JSON.parse(r.versions) }));
});
export const gameBySlug = async (slug: string) => (await listGames()).find((g) => g.slug === slug.toLowerCase()) ?? null;

/** Real database metrics. `show` flags tell the UI which counters are past the organic-volume threshold (STATS_MIN_*). */
export const siteStats = () => memo("stats", 60_000, async () => await db().prepare(`SELECT (SELECT COUNT(*) FROM mods WHERE status='approved') AS mods,
    (SELECT COALESCE(SUM(downloads),0) FROM versions v JOIN mods m ON m.id=v.mod_id WHERE m.status='approved') AS downloads,
    (SELECT COUNT(DISTINCT author_id) FROM mods WHERE status='approved') AS creators,
    (SELECT COUNT(*) FROM games WHERE status='approved') AS games`).get() as { mods: number; downloads: number; creators: number; games: number });

export type Creator = { avatar_url: string | null; external_url: string; id: number; username: string; bio: string; hue: number; created_at: string; mods: number; downloads: number; followers: number; is_seed: number };
export const creators = (limit = 50): Promise<Creator[]> => memo("creators" + limit, 60_000, async () => await db().prepare(`SELECT u.id,u.username,u.bio,u.hue,u.created_at,u.is_seed,u.avatar_url,u.external_url,
   (SELECT COUNT(*) FROM mods WHERE author_id=u.id AND status='approved') AS mods,
   COALESCE((SELECT SUM(v.downloads) FROM versions v JOIN mods m ON m.id=v.mod_id WHERE m.author_id=u.id AND m.status='approved'),0) AS downloads,
   (SELECT COUNT(*) FROM creator_follows WHERE creator_id=u.id) AS followers
   FROM users u WHERE EXISTS(SELECT 1 FROM mods WHERE author_id=u.id AND status='approved') ORDER BY downloads DESC LIMIT ?`).all(limit) as Creator[]);
export async function creatorByName(name: string): Promise<Creator | null> {
  return ((await db().prepare(`SELECT u.id,u.username,u.bio,u.hue,u.created_at,u.is_seed,u.avatar_url,u.external_url,
   (SELECT COUNT(*) FROM mods WHERE author_id=u.id AND status='approved') AS mods,
   COALESCE((SELECT SUM(v.downloads) FROM versions v JOIN mods m ON m.id=v.mod_id WHERE m.author_id=u.id AND m.status='approved'),0) AS downloads,
   (SELECT COUNT(*) FROM creator_follows WHERE creator_id=u.id) AS followers FROM users u WHERE u.username=?`).get(name)) as Creator | undefined) ?? null;
}

export type CommentRow = { id: number; body: string; created_at: string; username: string; user_id: number; hue: number };
export const commentsOf = async (modId: number) => await db().prepare(`SELECT c.id,c.body,c.created_at,c.user_id,u.username,u.hue FROM comments c JOIN users u ON u.id=c.user_id WHERE c.mod_id=? AND c.hidden=0 ORDER BY c.id DESC LIMIT 100`).all(modId) as CommentRow[];

/** Daily downloads for the last N days, oldest first, zero filled. */
export async function dailyDownloads(modIds: number[] | "all", days = 30, authorId?: number) {
  const out: { day: string; count: number }[] = [];
  let rows: { day: string; c: number }[];
  if (authorId) rows = await db().prepare(`SELECT day,SUM(count) c FROM download_stats WHERE mod_id IN (SELECT id FROM mods WHERE author_id=?) AND day>=date('now',?) GROUP BY day`).all(authorId, `-${days - 1} day`) as typeof rows;
  else rows = await db().prepare(`SELECT day,SUM(count) c FROM download_stats WHERE mod_id IN (${(modIds as number[]).map(() => "?").join(",") || "NULL"}) AND day>=date('now',?) GROUP BY day`).all(...(modIds as number[]), `-${days - 1} day`) as typeof rows;
  const map = new Map(rows.map((r) => [r.day, r.c]));
  for (let i = days - 1; i >= 0; i--) { const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10); out.push({ day: d, count: map.get(d) ?? 0 }); }
  return out;
}

export async function userState(userId: number | undefined, modId: number) {
  if (!userId) return { following: false, favorited: false, rating: 0 };
  const d = db();
  return {
    following: !!(await d.prepare("SELECT 1 FROM follows WHERE user_id=? AND mod_id=?").get(userId, modId)),
    favorited: !!(await d.prepare("SELECT 1 FROM favorites WHERE user_id=? AND mod_id=?").get(userId, modId)),
    rating: (await d.prepare("SELECT stars FROM ratings WHERE user_id=? AND mod_id=?").get(userId, modId) as { stars: number } | undefined)?.stars ?? 0,
  };
}

export function slugify(s: string) { return s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "mod"; }
export async function uniqueSlug(name: string) {
  const base = slugify(name); let s = base, i = 2;
  while (await db().prepare("SELECT 1 FROM mods WHERE slug=?").get(s)) s = `${base}-${i++}`;
  return s;
}

export type DepRow = { slug: string; name: string; kind: "required" | "optional"; game: string };
export const depsOf = async (modId: number) => await db().prepare(`SELECT m.slug,m.name,d.kind,g.name AS game FROM mod_deps d JOIN mods m ON m.id=d.dep_id JOIN games g ON g.slug=m.game_slug WHERE d.mod_id=? AND m.status='approved' ORDER BY d.kind DESC, m.name`).all(modId) as DepRow[];
export const galleryOf = async (modId: number) => ((await db().prepare("SELECT id,file FROM mod_images WHERE mod_id=? ORDER BY id").all(modId)) as { id: number; file: string }[]).map((r) => ({ id: r.id, url: `/api/v1/gallery/${r.file}` }));
