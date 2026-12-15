/** npm run batch:import <file or dir> [--fresh] [--dry]
 * Reads .json ({games,creators,mods}) or .jsonl (one record per line, with "type") files, validates, downloads URL images as small webp,
 * and merges into data/catalog/<game>.json. Idempotent, never deletes anything, resumable (progress in data/batch/.state.json). */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { normalize, type BRecord } from "./schema";
import { ROOT, saveImage, slugify } from "../import/common";

const CAT = path.join(ROOT, "data/catalog"), STATE = path.join(ROOT, "data/batch/.state.json");
export type Part = { game?: any; creators: any[]; mods: any[] };
const partFile = (slug: string) => path.join(CAT, slug + ".json");
const readPart = (slug: string): Part => (fs.existsSync(partFile(slug)) ? JSON.parse(fs.readFileSync(partFile(slug), "utf8")) : { creators: [], mods: [] });

function files(p: string): string[] {
  if (!fs.existsSync(p)) throw new Error("not found: " + p);
  if (fs.statSync(p).isFile()) return [p];
  return fs.readdirSync(p, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === "examples" ? [] : files(path.join(p, e.name))) : /\.jsonl?$/.test(e.name) ? [path.join(p, e.name)] : [])).sort();
}
function* records(file: string): Generator<{ raw: any; key: string }> {
  const text = fs.readFileSync(file, "utf8");
  if (file.endsWith(".jsonl")) { for (const line of text.split("\n")) { if (!line.trim()) continue; let raw: any; try { raw = JSON.parse(line); } catch { raw = null; } yield { raw, key: crypto.createHash("sha1").update(line).digest("hex").slice(0, 12) }; } return; }
  const j = JSON.parse(text);
  for (const [k, t] of [["games", "game"], ["creators", "creator"], ["mods", "mod"]] as const) for (const r of j[k] || []) yield { raw: { type: t, ...r }, key: crypto.createHash("sha1").update(JSON.stringify(r)).digest("hex").slice(0, 12) };
}

async function img(v: string | null, rel: string, o: { w: number; h?: number; q?: number }): Promise<string | null> {
  if (!v || v.startsWith("/media/")) return v;
  return saveImage(v, rel, { ...o, min: 100 });
}

(async () => {
  const args = process.argv.slice(2), fresh = args.includes("--fresh"), dry = args.includes("--dry"), target = args.find((a) => !a.startsWith("--"));
  if (!target) { console.error("usage: npm run batch:import <file or dir> [--fresh] [--dry]"); process.exit(1); }
  const state: Record<string, string[]> = fs.existsSync(STATE) && !fresh ? JSON.parse(fs.readFileSync(STATE, "utf8")) : {};
  const stats = { files: 0, games: 0, creators: 0, added: 0, updated: 0, unchanged: 0, skippedDone: 0, dupes: 0, invalid: 0 };
  const errors: string[] = [], dirty = new Map<string, Part>(), gamesSeen = new Set<string>();
  const part = (slug: string) => { if (!dirty.has(slug)) dirty.set(slug, readPart(slug)); return dirty.get(slug)!; };
  const flush = () => { if (dry) return; fs.mkdirSync(CAT, { recursive: true }); for (const [s, p] of dirty) fs.writeFileSync(partFile(s), JSON.stringify(p, null, 0)); dirty.clear(); fs.mkdirSync(path.dirname(STATE), { recursive: true }); fs.writeFileSync(STATE, JSON.stringify(state)); };
  const baseMods = fs.existsSync(path.join(ROOT, "data/catalog.json")) ? JSON.parse(fs.readFileSync(path.join(ROOT, "data/catalog.json"), "utf8")).mods : [];
  const seenKey = new Set<string>(), seenUrl = new Set<string>();
  const addSeen = (m: any) => { seenKey.add(m.origin + "\0" + m.originId); seenUrl.add(String(m.originUrl).replace(/\/$/, "")); };
  baseMods.forEach(addSeen); for (const f of fs.existsSync(CAT) ? fs.readdirSync(CAT) : []) for (const m of readPart(f.replace(/\.json$/, "")).mods || []) addSeen(m);
  const knownGames = () => new Set(fs.existsSync(CAT) ? fs.readdirSync(CAT).map((f) => f.replace(/\.json$/, "")) : []);
  const baseGames = new Set<string>(fs.existsSync(path.join(ROOT, "data/catalog.json")) ? JSON.parse(fs.readFileSync(path.join(ROOT, "data/catalog.json"), "utf8")).games.map((g: any) => g.slug) : []);
  for (const f of files(path.resolve(target))) {
    stats.files++; const rel = path.relative(ROOT, f), done = new Set(state[rel] || []); let n = 0;
    for (const { raw, key } of records(f)) {
      if (done.has(key)) { stats.skippedDone++; continue; }
      const r = raw ? normalize(raw) : "invalid JSON line";
      if (typeof r === "string") { stats.invalid++; if (errors.length < 40) errors.push(`${rel}: ${r}`); continue; }
      try {
        if (r.type === "game") {
          const p = part(r.slug); const g = { ...r, icon: await img(r.icon, `media/games/${r.slug}-icon`, { w: 256, h: 256 }), banner: await img(r.banner, `media/games/${r.slug}-banner`, { w: 1600, q: 72 }) } as any; delete g.type;
          if (JSON.stringify(p.game) === JSON.stringify(g)) stats.unchanged++; else { p.game = g; stats.games++; }
          gamesSeen.add(r.slug);
        } else if (r.type === "creator") {
          const p = part("_creators"), i = p.creators.findIndex((c: any) => c.origin === r.origin && c.name.toLowerCase() === r.name.toLowerCase());
          const c: any = { ...r, avatar: await img(r.avatar, `media/authors/${r.origin}-${slugify(r.name)}`, { w: 96, h: 96, q: 70 }) }; delete c.type;
          if (i >= 0) { if (JSON.stringify(p.creators[i]) === JSON.stringify(c)) stats.unchanged++; else { p.creators[i] = c; stats.creators++; } } else { p.creators.push(c); stats.creators++; }
        } else {
          const m: any = { ...r }; delete m.type;
          const own = part(r.gameSlug).mods.some((x: any) => x.origin === r.origin && x.originId === r.originId);
          if (!own && (seenKey.has(r.origin + "\0" + r.originId) || seenUrl.has(r.originUrl.replace(/\/$/, "")))) { stats.dupes++; done.add(key); state[rel] = [...done]; continue; }
          const p = part(r.gameSlug), dir = `media/mods/${r.origin}-${slugify(r.originId)}`;
          m.icon = await img(r.icon, `${dir}/icon`, { w: 192, h: 192, q: 70 });
          m.gallery = []; for (let i = 0; i < r.gallery.length; i++) { const g = await img(r.gallery[i], `${dir}/g${i}`, { w: 800, q: 66 }); if (g) m.gallery.push(g); }
          m.author = { ...r.author, avatar: await img(r.author.avatar, `media/authors/${r.origin}-${slugify(r.author.name)}`, { w: 96, h: 96, q: 70 }) };
          const i = p.mods.findIndex((x: any) => x.origin === r.origin && x.originId === r.originId);
          if (i < 0) { p.mods.push(m); addSeen(m); stats.added++; } else if (JSON.stringify(p.mods[i]) === JSON.stringify(m)) stats.unchanged++; else { p.mods[i] = m; stats.updated++; }
        }
        done.add(key); state[rel] = [...done];
      } catch (e) { stats.invalid++; errors.push(`${rel}: ${(e as Error).message}`); }
      if (++n % 200 === 0) flush();
    }
    flush();
  }
  // Mods need a game: either in the base catalog, a part file with a game record, or this batch.
  const have = knownGames(); const orphan: string[] = [];
  for (const [s, p] of dirty) if (!p.game && !baseGames.has(s) && s !== "_creators") orphan.push(s);
  for (const s of have) { const p = readPart(s); if (s !== "_creators" && !p.game && !baseGames.has(s)) orphan.push(s); }
  console.log(`batch report${dry ? " (dry run, nothing written)" : ""}\n  files: ${stats.files}\n  games added/updated: ${stats.games}\n  creators added/updated: ${stats.creators}\n  mods added: ${stats.added}\n  mods updated: ${stats.updated}\n  duplicates skipped (same source id or URL): ${stats.dupes}\n  unchanged: ${stats.unchanged}\n  skipped (already done in an earlier run): ${stats.skippedDone}\n  invalid: ${stats.invalid}`);
  if (errors.length) console.log("  first errors:\n    " + errors.join("\n    "));
  if (orphan.length) console.log("  WARNING: mods for games without a game record: " + [...new Set(orphan)].join(", "));
  console.log("Nothing is deleted. Reload into the database with: npm run import:load (also happens on app start).");
})();
