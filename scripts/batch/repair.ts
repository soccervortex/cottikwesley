/** npm run batch:repair [--dry]: fills missing mod icons and author avatars in data/catalog/*.json.
 * 1. Links images already on disk. 2. Downloads the rest from the source (GitHub owner avatar, Modrinth API, Steam profile / workshop page, uMod).
 * Entries with no image at the source stay empty (the UI then shows a letter tile). Idempotent. */
import fs from "node:fs";
import path from "node:path";
import { ROOT, get, saveImage, slugify } from "../import/common";

const CAT = path.join(ROOT, "data/catalog"), PUB = path.join(ROOT, "public"), dry = process.argv.includes("--dry");
const txt = async (u: string) => { try { const r = await get(u); return r.ok ? await r.text() : ""; } catch { return ""; } };
const json = async (u: string) => { try { return JSON.parse(await txt(u)); } catch { return null; } };
const stats: Record<string, number> = {};
const bump = (k: string) => (stats[k] = (stats[k] || 0) + 1);
const avCache = new Map<string, Promise<string | null>>();

async function avatarUrl(origin: string, name: string, url: string): Promise<string | null> {
  if (origin === "github") return `https://github.com/${name}.png?size=128`;
  if (origin === "modrinth") return (await json(`https://api.modrinth.com/v2/user/${encodeURIComponent(name)}`))?.avatar_url || null;
  if (origin === "steam") return /<avatarFull><!\[CDATA\[(.*?)\]\]>/.exec(await txt(url + "/?xml=1"))?.[1] || null;
  return null;
}
async function iconUrl(m: any): Promise<string | null> {
  if (m.origin === "github") return `https://github.com/${m.author.name}.png?size=256`;
  if (m.origin === "modrinth") return (await json(`https://api.modrinth.com/v2/project/${m.originId}`))?.icon_url || null;
  if (m.origin === "steam") { const h = await txt(m.originUrl); return /property="og:image"\s+content="([^"]+)"/.exec(h)?.[1] || null; }
  return null;
}
async function pool<T>(items: T[], n: number, f: (x: T) => Promise<void>) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) await f(items[i++]); })); }

(async () => {
  const parts = fs.readdirSync(CAT).filter((f) => f.endsWith(".json")).map((f) => ({ f: path.join(CAT, f), j: JSON.parse(fs.readFileSync(path.join(CAT, f), "utf8")) }));
  const mods = parts.flatMap((p) => p.j.mods || []);
  const exists = (rel: string) => fs.existsSync(path.join(PUB, rel + ".webp"));
  const todo: (() => Promise<void>)[] = [];
  for (const m of mods) {
    if (!m.icon) { const rel = `media/mods/${m.origin}-${slugify(m.originId)}/icon`; if (exists(rel)) { m.icon = "/" + rel + ".webp"; bump("icon linked"); } else todo.push(async () => { const u = await iconUrl(m); const r = u && await saveImage(u, rel, { w: 192, h: 192, q: 70, min: 32 }); if (r) { m.icon = r; bump("icon downloaded"); } else bump("icon unavailable"); }); }
    if (!m.author.avatar) {
      const rel = `media/authors/${m.origin}-${slugify(m.author.name)}`;
      if (exists(rel)) { m.author.avatar = "/" + rel + ".webp"; bump("avatar linked"); } else todo.push(async () => {
        if (!avCache.has(rel)) avCache.set(rel, (async () => { const u = await avatarUrl(m.origin, m.author.name, m.author.url); return u ? saveImage(u, rel, { w: 96, h: 96, q: 70, min: 32 }) : null; })());
        const r = await avCache.get(rel); if (r) { m.author.avatar = r; bump("avatar downloaded"); } else bump("avatar unavailable");
      });
    }
  }
  await pool(todo, 8, (t) => t());
  // Same author in other mods/creators lists picks up the avatar found above.
  const av = new Map<string, string>(); for (const m of mods) if (m.author.avatar) av.set(m.origin + ":" + m.author.name, m.author.avatar);
  for (const m of mods) if (!m.author.avatar && av.has(m.origin + ":" + m.author.name)) { m.author.avatar = av.get(m.origin + ":" + m.author.name); bump("avatar shared"); }
  for (const p of parts) for (const c of p.j.creators || []) if (!c.avatar && av.has(c.origin + ":" + c.name)) { c.avatar = av.get(c.origin + ":" + c.name); bump("creator avatar"); }
  if (!dry) for (const p of parts) fs.writeFileSync(p.f, JSON.stringify(p.j, null, 0));
  console.log(stats);
})();
