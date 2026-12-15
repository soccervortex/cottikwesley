/** Image audit: `npm run audit:images [-- --live https://site]`.
 *  Reads every image reference in the database (games, mods, creators), checks that local files exist, are tracked by git, decode as images
 *  and have a sane size, and that remote URLs answer 200 with an image content type. With --live it also fetches the local paths from the running site.
 *  Rows with no image at all are listed too (the UI draws a generated gradient/initials tile for them). */
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import sharp from "sharp";
import { db, catalogReady } from "../src/lib/db";

const live = process.argv.includes("--live") ? process.argv[process.argv.indexOf("--live") + 1] : "";
type Ref = { kind: string; owner: string; field: string; url: string | null };
(async () => {
  await catalogReady();
  const d = db(), refs: Ref[] = [];
  for (const g of (await d.prepare("SELECT slug,icon,banner FROM games").all()) as any[]) { refs.push({ kind: "game", owner: g.slug, field: "banner", url: g.banner }, { kind: "game", owner: g.slug, field: "icon", url: g.icon }); }
  for (const m of (await d.prepare("SELECT slug,icon_url,icon_file,gallery FROM mods WHERE status='approved'").all()) as any[]) {
    refs.push({ kind: "mod", owner: m.slug, field: "icon", url: m.icon_url || (m.icon_file ? `/api/v1/media/${m.slug}` : null) });
    for (const u of JSON.parse(m.gallery || "[]")) refs.push({ kind: "mod", owner: m.slug, field: "gallery", url: u });
  }
  for (const u of (await d.prepare("SELECT username,avatar_url FROM users WHERE EXISTS(SELECT 1 FROM mods WHERE author_id=users.id AND status='approved')").all()) as any[]) refs.push({ kind: "creator", owner: u.username, field: "avatar", url: u.avatar_url });
  const tracked = new Set(execSync("git ls-files public", { maxBuffer: 1 << 28 }).toString().split("\n"));
  const problems: string[] = [], empty: Record<string, string[]> = {};
  const seen = new Map<string, string | null>();
  const check = async (r: Ref): Promise<string | null> => {
    const u = r.url!;
    if (u.startsWith("/media/")) {
      const f = path.join("public", u.split("?")[0]);
      if (!fs.existsSync(f)) return "file missing on disk";
      if (!tracked.has(f)) return "file not tracked by git (missing after a deploy)";
      const st = fs.statSync(f); if (st.size < 100) return `file too small (${st.size} bytes)`;
      try { const md = await sharp(f).metadata(); if (!md.width || !md.height || md.width < 16 || md.height < 16) return `tiny image ${md.width}x${md.height}`; } catch { return "not a decodable image"; }
      if (live) { const res = await fetch(live + u, { method: "GET" }).catch(() => null); if (!res || res.status !== 200 || !(res.headers.get("content-type") || "").startsWith("image/")) return `live site answered ${res?.status} ${res?.headers.get("content-type")}`; }
      return null;
    }
    if (/^https?:\/\//.test(u)) {
      const res = await fetch(u, { method: "GET", headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(15000) }).catch(() => null);
      if (!res) return "request failed"; if (res.status !== 200) return `HTTP ${res.status}`;
      if (!(res.headers.get("content-type") || "").startsWith("image/")) return `content type ${res.headers.get("content-type")}`; return null;
    }
    return "unsupported url form";
  };
  const queue = refs.filter((r) => r.url);
  for (const r of refs) if (!r.url && r.field !== "gallery") (empty[`${r.kind}.${r.field}`] ??= []).push(r.owner);
  let i = 0;
  await Promise.all(Array.from({ length: 16 }, async () => { while (i < queue.length) { const r = queue[i++]; let res = seen.get(r.url!); if (res === undefined) { res = await check(r); seen.set(r.url!, res); } if (res) problems.push(`${r.kind} ${r.owner} ${r.field} ${r.url}: ${res}`); } }));
  console.log(`checked ${seen.size} distinct image urls (${queue.length} references)`);
  console.log(`broken: ${problems.length}`); for (const p of problems.slice(0, 200)) console.log("  " + p);
  for (const [k, v] of Object.entries(empty)) console.log(`no image (fallback tile is drawn): ${k} ${v.length}${v.length < 15 ? " " + v.join(", ") : ""}`);
  process.exit(problems.length ? 2 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
