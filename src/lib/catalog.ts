import type { Database } from "./sqlite";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

type CV = { version: string; channel: string; gameVersions: string[]; loaders: string[]; changelog: string; externalUrl: string; fileName: string; size: number; downloads: number; created: string };
type CM = { origin: string; originId: string; gameSlug: string; name: string; summary: string; description: string; category: string; tags: string[]; author: { name: string; url: string; avatar: string | null }; license: string; originUrl: string; sourceUrl: string; issuesUrl: string; icon: string | null; gallery: string[]; downloads: number; followers: number; created: string; updated: string; versions: CV[] };
type CG = { slug: string; name: string; tagline: string; genre: string; hue: number; loaders: string[]; versions: string[]; icon: string | null; banner: string | null; credit: string; official: string };

const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "mod";
const ts = (iso: string) => (iso || new Date().toISOString()).replace("T", " ").slice(0, 19);

/** Load data/catalog.json (written by scripts/import) into the database. Idempotent: rerunning updates source fields and keeps download counts earned on this site. */
export function loadCatalog(d: Database, force = false): { games: number; mods: number } | null {
  const dataDir = path.join(process.cwd(), "data"), file = path.join(dataDir, "catalog.json"), partDir = path.join(dataDir, "catalog");
  const parts = fs.existsSync(partDir) ? fs.readdirSync(partDir).filter((f) => f.endsWith(".json")).sort().map((f) => path.join(partDir, f)) : [];
  if (!fs.existsSync(file) && !parts.length) return null;
  const done = d.prepare("PRAGMA user_version").get() as { user_version: number };
  let sig = 0; for (const f of [file, ...parts]) if (fs.existsSync(f)) { const s = fs.statSync(f); sig = (sig * 31 + Math.floor(s.mtimeMs / 1000) + s.size) % 2_000_000_000; }
  const key = sig;
  if (!force && done.user_version === key) return null;
  // Base catalog.json plus split part files in data/catalog/ (one per game, written by npm run batch:import). Parts win on conflicts.
  const base = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, "utf8")) as { games: CG[]; mods: CM[] }) : { games: [], mods: [] };
  const gm = new Map(base.games.map((g) => [g.slug, g])), mm = new Map(base.mods.map((m) => [m.origin + "\0" + m.originId, m])), creators = new Map<string, { bio?: string }>();
  for (const f of parts) { const p = JSON.parse(fs.readFileSync(f, "utf8")); if (p.game) gm.set(p.game.slug, p.game); for (const m of p.mods || []) mm.set(m.origin + "\0" + m.originId, m); for (const c of p.creators || []) creators.set(`${c.origin}:${c.name.toLowerCase()}`, c); }
  const cat = { games: [...gm.values()], mods: [...mm.values()] };
  let n = 0;
  d.transaction(() => {
    // Remove the old demo content (sample mods, sample creators, invented games).
    d.prepare("DELETE FROM mods WHERE is_seed=1").run();
    d.prepare("DELETE FROM users WHERE is_seed=1").run();
    const slugs = cat.games.map((g) => g.slug);
    d.prepare(`DELETE FROM games WHERE slug NOT IN (${slugs.map(() => "?").join(",")}) AND slug NOT IN (SELECT game_slug FROM mods)`).run(...slugs);
    const upG = d.prepare(`INSERT INTO games(slug,name,tagline,genre,hue,loaders,versions,icon,banner,credit,official_url) VALUES(?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(slug) DO UPDATE SET name=excluded.name,tagline=excluded.tagline,genre=excluded.genre,hue=excluded.hue,loaders=excluded.loaders,versions=excluded.versions,icon=excluded.icon,banner=excluded.banner,credit=excluded.credit,official_url=excluded.official_url`);
    for (const g of cat.games) upG.run(g.slug, g.name, g.tagline, g.genre, g.hue, JSON.stringify(g.loaders), JSON.stringify(g.versions), g.icon, g.banner, g.credit, g.official);
    const uid = (a: CM["author"], origin: string) => {
      const k = `${origin}:${a.name.toLowerCase()}`;
      const ex = d.prepare("SELECT id FROM users WHERE external_key=?").get(k) as { id: number } | undefined;
      if (ex) { d.prepare("UPDATE users SET avatar_url=?,external_url=? WHERE id=?").run(a.avatar, a.url, ex.id); return ex.id; }
      let name = a.name.replace(/[^\w.\- ]/g, "").trim().slice(0, 30) || "creator";
      if (d.prepare("SELECT 1 FROM users WHERE username=?").get(name)) name = `${name}-${origin}`.slice(0, 40);
      for (let i = 2; d.prepare("SELECT 1 FROM users WHERE username=?").get(name); i++) name = `${name.replace(/-\d+$/, "")}-${i}`;
      const bio = creators.get(k)?.bio || `Creator on ${origin === "github" ? "GitHub" : origin === "umod" ? "uMod" : origin === "steam" ? "the Steam Workshop" : origin === "thunderstore" ? "Thunderstore" : origin === "factorio" ? "the Factorio mod portal" : "Modrinth"}. Their mods are listed here with credit and a link to the original page.`;
      return Number(d.prepare("INSERT INTO users(username,email,password_hash,bio,hue,avatar_url,external_url,external_key,imported) VALUES(?,?,?,?,?,?,?,?,1)").run(name, `${crypto.createHash("sha1").update(k).digest("hex").slice(0, 16)}@imported.invalid`, "imported$unusable$" + crypto.randomBytes(8).toString("hex"), bio, parseInt(crypto.createHash("md5").update(k).digest("hex").slice(0, 4), 16) % 360, a.avatar, a.url, k).lastInsertRowid);
    };
    const insM = d.prepare(`INSERT INTO mods(slug,name,summary,description,category,game_slug,author_id,license,source_url,issues_url,icon_url,gallery,tags,origin,origin_id,origin_url,origin_author,origin_author_url,origin_downloads,origin_followers,status,is_seed,created_at,updated_at)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'approved',0,?,?)`);
    const updM = d.prepare(`UPDATE mods SET name=?,summary=?,description=?,category=?,game_slug=?,author_id=CASE WHEN claimed=1 THEN author_id ELSE ? END,license=?,source_url=?,issues_url=?,icon_url=?,gallery=?,tags=?,origin_url=?,origin_author=?,origin_author_url=?,origin_downloads=?,origin_followers=?,updated_at=? WHERE id=?`);
    for (const m of cat.mods) {
      const author = uid(m.author, m.origin), ex = d.prepare("SELECT id FROM mods WHERE origin=? AND origin_id=?").get(m.origin, m.originId) as { id: number } | undefined;
      let id: number;
      if (ex) { id = ex.id; updM.run(m.name, m.summary, m.description, m.category, m.gameSlug, author, m.license, m.sourceUrl, m.issuesUrl, m.icon, JSON.stringify(m.gallery), JSON.stringify(m.tags), m.originUrl, m.author.name, m.author.url, m.downloads, m.followers, ts(m.updated), id); }
      else {
        let slug = slugify(m.name); if (d.prepare("SELECT 1 FROM mods WHERE slug=?").get(slug)) slug = `${slug}-${m.gameSlug}`.slice(0, 60);
        for (let i = 2; d.prepare("SELECT 1 FROM mods WHERE slug=?").get(slug); i++) slug = `${slug.replace(/-\d+$/, "")}-${i}`;
        id = Number(insM.run(slug, m.name, m.summary, m.description, m.category, m.gameSlug, author, m.license, m.sourceUrl, m.issuesUrl, m.icon, JSON.stringify(m.gallery), JSON.stringify(m.tags), m.origin, m.originId, m.originUrl, m.author.name, m.author.url, m.downloads, m.followers, ts(m.created), ts(m.updated)).lastInsertRowid);
      }
      for (const v of [...m.versions].reverse()) {
        const e = d.prepare("SELECT id,downloads,source_downloads FROM versions WHERE mod_id=? AND version=?").get(id, v.version) as { id: number; downloads: number; source_downloads: number } | undefined;
        if (e) d.prepare("UPDATE versions SET channel=?,game_versions=?,loaders=?,changelog=?,external_url=?,file_name=?,size=?,downloads=?,source_downloads=? WHERE id=?").run(v.channel, JSON.stringify(v.gameVersions), JSON.stringify(v.loaders), v.changelog, v.externalUrl, v.fileName, v.size, v.downloads + Math.max(0, e.downloads - e.source_downloads), v.downloads, e.id);
        else d.prepare("INSERT INTO versions(mod_id,version,channel,game_versions,loaders,changelog,external_url,file_name,size,downloads,source_downloads,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)").run(id, v.version, v.channel, JSON.stringify(v.gameVersions), JSON.stringify(v.loaders), v.changelog, v.externalUrl, v.fileName, v.size, v.downloads, v.downloads, ts(v.created));
      }
      n++;
    }
  })();
  d.pragma(`user_version = ${key}`);
  return { games: cat.games.length, mods: n };
}
