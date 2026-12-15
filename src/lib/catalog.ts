import type { Database } from "./pg";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

type CV = { version: string; channel: string; gameVersions: string[]; loaders: string[]; changelog: string; externalUrl: string; fileName: string; size: number; downloads: number; created: string };
type CM = { origin: string; originId: string; gameSlug: string; name: string; summary: string; description: string; category: string; tags: string[]; author: { name: string; url: string; avatar: string | null }; license: string; originUrl: string; sourceUrl: string; issuesUrl: string; icon: string | null; gallery: string[]; downloads: number; followers: number; created: string; updated: string; versions: CV[] };
type CG = { slug: string; name: string; tagline: string; genre: string; hue: number; loaders: string[]; versions: string[]; icon: string | null; banner: string | null; credit: string; official: string };

const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "mod";
const ts = (iso: string) => (iso || new Date().toISOString()).replace("T", " ").slice(0, 19);
/** Local /media files must exist and not be an empty stub; otherwise the reference is dropped so the UI draws a generated tile instead of a broken image. */
const media = (u: string | null | undefined): string | null => {
  if (!u) return null;
  if (!u.startsWith("/media/")) return u;
  try { return fs.statSync(path.join(process.cwd(), "public", u.split("?")[0])).size >= 100 ? u : null; } catch { return null; }
};
const md5hue = (k: string) => parseInt(crypto.createHash("md5").update(k).digest("hex").slice(0, 4), 16) % 360;
const SRC: Record<string, string> = { github: "GitHub", umod: "uMod", steam: "the Steam Workshop", thunderstore: "Thunderstore", factorio: "the Factorio mod portal" };

/** Multi-row upsert in chunks (keeps round trips low; the database can be far away). Returns RETURNING rows when asked. */
async function bulk(d: Database, table: string, cols: string[], rows: unknown[][], tail: string, returning = ""): Promise<any[]> {
  const out: any[] = [], per = Math.max(1, Math.floor(30000 / cols.length));
  for (let i = 0; i < rows.length; i += per) {
    const chunk = rows.slice(i, i + per), params: unknown[] = [];
    const values = chunk.map((r) => `(${r.map((v) => { params.push(v); return `$${params.length}`; }).join(",")})`).join(",");
    const res = await d.run(`INSERT INTO ${table}(${cols.join(",")}) VALUES ${values} ${tail} ${returning}`, params.map((v) => (v === undefined ? null : v)) as unknown[]);
    out.push(...res.rows);
  }
  return out;
}

/** Load data/catalog.json plus data/catalog/*.json into the database. Idempotent: reruns update source fields and keep download counts earned on this site.
 *  Skips quickly when the files did not change (signature kept in the meta table). Guarded by an advisory lock so two instances do not race. */
export async function loadCatalog(d: Database, force = false): Promise<{ games: number; mods: number } | null> {
  const dataDir = path.join(process.cwd(), "data"), file = path.join(dataDir, "catalog.json"), partDir = path.join(dataDir, "catalog");
  const parts = fs.existsSync(partDir) ? fs.readdirSync(partDir).filter((f) => f.endsWith(".json")).sort().map((f) => path.join(partDir, f)) : [];
  if (!fs.existsSync(file) && !parts.length) return null;
  const sigH = crypto.createHash("sha1");
  for (const f of [file, ...parts]) if (fs.existsSync(f)) sigH.update(`${path.basename(f)}:${fs.statSync(f).size};`);
  const sig = "v4:" + sigH.digest("hex");
  const meta = async () => (await d.prepare("SELECT value FROM meta WHERE key='catalog_sig'").get()) as { value: string } | undefined;
  if (!force && (await meta())?.value === sig) return null;

  const base = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, "utf8")) as { games: CG[]; mods: CM[] }) : { games: [], mods: [] };
  const gm = new Map(base.games.map((g) => [g.slug, g])), mm = new Map(base.mods.map((m) => [m.origin + "\0" + m.originId, m])), creators = new Map<string, { bio?: string }>();
  for (const f of parts) { const p = JSON.parse(fs.readFileSync(f, "utf8")); if (p.game) gm.set(p.game.slug, p.game); for (const m of p.mods || []) mm.set(m.origin + "\0" + m.originId, m); for (const c of p.creators || []) creators.set(`${c.origin}:${c.name.toLowerCase()}`, c); }
  const games = [...gm.values()], mods = [...mm.values()];

  let skipped = false;
  try {
    await d.tx(async () => {
      // one loader at a time across instances (released at commit)
      if (!(((await d.prepare("SELECT pg_try_advisory_xact_lock(727002) AS ok").get()) as { ok: boolean }).ok)) { skipped = true; return; }
      if (!force && (await meta())?.value === sig) { skipped = true; return; }
      await d.prepare("DELETE FROM mods WHERE is_seed=1").run();
      await d.prepare("DELETE FROM users WHERE is_seed=1").run();
      const slugs = games.map((g) => g.slug);
      await d.prepare("DELETE FROM games WHERE NOT (slug = ANY(?)) AND slug NOT IN (SELECT game_slug FROM mods)").run(slugs);
      await bulk(d, "games", ["slug", "name", "tagline", "genre", "hue", "loaders", "versions", "icon", "banner", "credit", "official_url"],
        games.map((g) => [g.slug, g.name, g.tagline, g.genre, g.hue, JSON.stringify(g.loaders), JSON.stringify(g.versions), media(g.icon), media(g.banner), g.credit, g.official]),
        "ON CONFLICT(slug) DO UPDATE SET name=excluded.name,tagline=excluded.tagline,genre=excluded.genre,hue=excluded.hue,loaders=excluded.loaders,versions=excluded.versions,icon=excluded.icon,banner=excluded.banner,credit=excluded.credit,official_url=excluded.official_url");

      // creators
      const userByKey = new Map<string, number>();
      for (const u of (await d.prepare("SELECT id,external_key FROM users WHERE external_key IS NOT NULL").all()) as { id: number; external_key: string }[]) userByKey.set(u.external_key, u.id);
      const names = new Set(((await d.prepare("SELECT lower(username::text) AS n FROM users").all()) as { n: string }[]).map((r) => r.n));
      const newUsers = new Map<string, unknown[]>(), authorMeta = new Map<string, CM["author"]>();
      for (const m of mods) {
        const k = `${m.origin}:${m.author.name.toLowerCase()}`;
        authorMeta.set(k, m.author);
        if (userByKey.has(k) || newUsers.has(k)) continue;
        let name = m.author.name.replace(/[^\w.\- ]/g, "").trim().slice(0, 30) || "creator";
        if (names.has(name.toLowerCase())) name = `${name}-${m.origin}`.slice(0, 40);
        for (let i = 2; names.has(name.toLowerCase()); i++) name = `${name.replace(/-\d+$/, "")}-${i}`;
        names.add(name.toLowerCase());
        const bio = creators.get(k)?.bio || `Creator on ${SRC[m.origin] || "Modrinth"}. Their mods are listed here with credit and a link to the original page.`;
        newUsers.set(k, [name, `${crypto.createHash("sha1").update(k).digest("hex").slice(0, 16)}@imported.invalid`, "imported$unusable$" + crypto.randomBytes(8).toString("hex"), bio, md5hue(k), media(m.author.avatar), m.author.url, k, 1]);
      }
      const created = await bulk(d, "users", ["username", "email", "password_hash", "bio", "hue", "avatar_url", "external_url", "external_key", "imported"], [...newUsers.values()], "ON CONFLICT DO NOTHING", "RETURNING id,external_key");
      for (const r of created) userByKey.set(r.external_key, r.id);
      // refresh avatar and link of existing creators
      const upd = [...authorMeta].filter(([k]) => userByKey.has(k) && !newUsers.has(k));
      for (let i = 0; i < upd.length; i += 1000) {
        const ch = upd.slice(i, i + 1000);
        await d.prepare("UPDATE users u SET avatar_url=v.a, external_url=v.e FROM (SELECT unnest(?::text[]) AS k, unnest(?::text[]) AS a, unnest(?::text[]) AS e) v WHERE u.external_key=v.k").run(ch.map(([k]) => k), ch.map(([, a]) => media(a.avatar)), ch.map(([, a]) => a.url));
      }

      // mods
      const slugSet = new Set(((await d.prepare("SELECT slug FROM mods").all()) as { slug: string }[]).map((r) => r.slug));
      const existing = new Map<string, number>();
      for (const r of (await d.prepare("SELECT id,origin,origin_id FROM mods WHERE origin IS NOT NULL").all()) as { id: number; origin: string; origin_id: string }[]) existing.set(r.origin + "\0" + r.origin_id, r.id);
      const modRows = mods.map((m) => {
        let slug = "";
        if (!existing.has(m.origin + "\0" + m.originId)) {
          slug = slugify(m.name); if (slugSet.has(slug)) slug = `${slug}-${m.gameSlug}`.slice(0, 60);
          for (let i = 2; slugSet.has(slug); i++) slug = `${slug.replace(/-\d+$/, "")}-${i}`;
          slugSet.add(slug);
        } else slug = `__existing__${m.origin}:${m.originId}`;
        return [slug, m.name, m.summary, m.description, m.category, m.gameSlug, userByKey.get(`${m.origin}:${m.author.name.toLowerCase()}`), m.license, m.sourceUrl, m.issuesUrl, media(m.icon), JSON.stringify((m.gallery || []).map(media).filter(Boolean)), JSON.stringify(m.tags), m.origin, m.originId, m.originUrl, m.author.name, m.author.url, m.downloads, m.followers, "approved", 0, ts(m.created), ts(m.updated)];
      });
      const mcols = ["slug", "name", "summary", "description", "category", "game_slug", "author_id", "license", "source_url", "issues_url", "icon_url", "gallery", "tags", "origin", "origin_id", "origin_url", "origin_author", "origin_author_url", "origin_downloads", "origin_followers", "status", "is_seed", "created_at", "updated_at"];
      const ret = await bulk(d, "mods", mcols, modRows,
        `ON CONFLICT(origin, origin_id) WHERE origin IS NOT NULL DO UPDATE SET name=excluded.name,summary=excluded.summary,description=excluded.description,category=excluded.category,game_slug=excluded.game_slug,
         author_id=CASE WHEN mods.claimed=1 THEN mods.author_id ELSE excluded.author_id END,license=excluded.license,source_url=excluded.source_url,issues_url=excluded.issues_url,icon_url=excluded.icon_url,gallery=excluded.gallery,tags=excluded.tags,
         origin_url=excluded.origin_url,origin_author=excluded.origin_author,origin_author_url=excluded.origin_author_url,origin_downloads=excluded.origin_downloads,origin_followers=excluded.origin_followers,updated_at=excluded.updated_at`, "RETURNING id,origin,origin_id");
      const modId = new Map<string, number>(ret.map((r) => [r.origin + "\0" + r.origin_id, r.id]));

      // versions (oldest first so the newest gets the highest id)
      const vrows: unknown[][] = [], seen = new Set<string>();
      for (const m of mods) {
        const id = modId.get(m.origin + "\0" + m.originId)!;
        for (const v of [...m.versions].reverse()) {
          const key = id + "\0" + v.version; if (seen.has(key)) continue; seen.add(key);
          vrows.push([id, v.version, v.channel, JSON.stringify(v.gameVersions), JSON.stringify(v.loaders), v.changelog, v.externalUrl, v.fileName, v.size, v.downloads, v.downloads, ts(v.created)]);
        }
      }
      await bulk(d, "versions", ["mod_id", "version", "channel", "game_versions", "loaders", "changelog", "external_url", "file_name", "size", "downloads", "source_downloads", "created_at"], vrows,
        "ON CONFLICT(mod_id, version) DO UPDATE SET channel=excluded.channel,game_versions=excluded.game_versions,loaders=excluded.loaders,changelog=excluded.changelog,external_url=excluded.external_url,file_name=excluded.file_name,size=excluded.size,downloads=excluded.downloads+GREATEST(0,versions.downloads-versions.source_downloads),source_downloads=excluded.source_downloads");
      await d.prepare("UPDATE mods SET downloads_total=s.d FROM (SELECT mod_id, SUM(downloads) AS d FROM versions GROUP BY mod_id) s WHERE s.mod_id=mods.id AND mods.downloads_total<>s.d").run();
      await d.prepare("INSERT INTO meta(key,value) VALUES('catalog_sig',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(sig);
    });
    return skipped ? null : { games: games.length, mods: mods.length };
  } finally { /* lock is transaction scoped */ }
}
