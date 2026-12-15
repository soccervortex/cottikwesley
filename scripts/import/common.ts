import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import sharp from "sharp";

export const ROOT = path.resolve(__dirname, "../..");
export const PUBLIC = path.join(ROOT, "public");
export const UA = "modplatform-importer/1.0 (+https://modplatform.stratahost.xyz)";
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "mod";

export async function get(url: string, init: RequestInit = {}, tries = 3): Promise<Response> {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { ...init, headers: { "User-Agent": UA, ...(init.headers || {}) }, signal: AbortSignal.timeout(25000) });
      if (r.status === 429 && i < tries) { await sleep(3000 * (i + 1)); continue; }
      return r;
    } catch (e) { if (i >= tries) throw e; await sleep(1500); }
  }
}
export const getJson = async <T = any>(url: string, init?: RequestInit): Promise<T> => {
  const r = await get(url, init); if (!r.ok) throw new Error(`${r.status} ${url}`); return (await r.json()) as T;
};

/** GitHub REST via the gh CLI (authenticated, so 5000 requests per hour). */
export function gh<T = any>(apiPath: string, raw = false): T | null {
  try {
    const out = execFileSync("gh", ["api", ...(raw ? ["-H", "Accept: application/vnd.github.raw"] : []), apiPath], { encoding: "utf8", maxBuffer: 64e6, stdio: ["ignore", "pipe", "ignore"] });
    return raw ? (out as unknown as T) : JSON.parse(out);
  } catch { return null; }
}

/** Download an image, resize it and store it as webp under public/media. Returns the public path or null. Skips work when the file already exists. */
const failedImages = new Set<string>(); // images that could not be fetched in this run are not retried (the parallel prefetch already tried)
export async function saveImage(url: string, rel: string, o: { w: number; h?: number; min?: number; q?: number } = { w: 960 }): Promise<string | null> {
  const file = rel.replace(/\.\w+$/, "") + ".webp", dest = path.join(PUBLIC, file);
  if (fs.existsSync(dest)) return "/" + file;
  if (failedImages.has(dest)) return null;
  try {
    const r = await get(url); if (!r.ok) { failedImages.add(dest); return null; }
    const buf = Buffer.from(await r.arrayBuffer());
    const img = sharp(buf, { animated: false }), meta = await img.metadata();
    if (!meta.width || !meta.height || meta.width < (o.min ?? 0)) { failedImages.add(dest); return null; }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    const out = await img.resize(o.w, o.h, { fit: "cover", position: "attention", withoutEnlargement: !o.h }).webp({ quality: o.q ?? 74 }).toBuffer();
    fs.writeFileSync(dest, out);
    return "/" + file;
  } catch { failedImages.add(dest); return null; }
}

/** Reduce markdown or HTML to the small markdown subset the site renders (headings, lists, bold, code, links). */
export function toPlain(s: string, max = 4000): string {
  let t = (s || "").replace(/\r/g, "").replace(/<!--[\s\S]*?-->/g, "").replace(/!\[[^\]]*\]\([^)]*\)/g, "").replace(/\[\]\([^)]*\)/g, "").replace(/\[!\[[^\]]*\]\([^)]*\)\]\([^)]*\)/g, "")
    .replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|h\d|li|tr)>/gi, "\n").replace(/<li>/gi, "- ").replace(/<a [^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/gi, "[$2]($1)").replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/^\s*\|.*\|\s*$/gm, "").replace(/^```.*$/gm, "").replace(/^(={3,}|-{3,})\s*$/gm, "").replace(/\n{3,}/g, "\n\n").replace(/[ \t]+$/gm, "").trim();
  if (t.length > max) { t = t.slice(0, max); t = t.slice(0, t.lastIndexOf("\n") > max * 0.6 ? t.lastIndexOf("\n") : max).trim() + "\n\nRead the full description at the original source."; }
  return t.replace(/\u2014|\u2013/g, "-");
}
export const clean = (s: string) => (s || "").replace(/[\u2014\u2013]/g, "-").trim();

const CAT: [RegExp, string][] = [[/librar|framework|\bapi\b|script ?extender|\bskse|\bf4se|red4ext|redscript|codeware|loader|dependency|core\b|smapi|lib\b/i, "Library"], [/shader|graphic|texture|lighting|visual|reshade|enb\b|render|\bhd\b|retexture|\bskin|cosmetic|camera|weather/i, "Graphics"], [/sound|music|audio|soundtrack|voice|radio/i, "Audio"], [/\bui\b|interface|menu|manager|tool|utility|cheat|optimi|performance|\bfix|patch|inventory|map\b|minimap|helper|mod ?config|settings|admin|chat|backup|\bhud/i, "Utility"], [/quest|npc|follower|expansion|content|world|biome|dimension|armou?r|weapon|items?\b|decor|furniture|house|clothes|hair|build|location|city/i, "Content"]];
export function categorize(text: string, hint?: string): string { if (hint) return hint; for (const [re, c] of CAT) if (re.test(text)) return c; return "Gameplay"; }
