import { NextRequest } from "next/server";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { db, FILES_DIR } from "@/lib/db";
import { actor, body, fail, json, str } from "@/lib/api";
import { findArt, isChoiceUrl } from "@/lib/art-sources";
import { isStaff } from "@/lib/auth";
export const dynamic = "force-dynamic";
const dir = () => path.join(FILES_DIR, "games");
const clean = (s: string | null) => (s || "").replace(/[^a-z0-9-]/g, "").slice(0, 80);

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  if (p.get("find")) {
    const u = await actor(req); if (!u || !isStaff(u)) return fail("forbidden", 403);
    const g = (await db().prepare("SELECT name,steam_id AS steam,wikidata_id AS wikidata FROM games WHERE slug=?").get(clean(p.get("slug")))) as { name: string; steam: number | null; wikidata: string | null } | undefined;
    return g ? json({ choices: await findArt(g) }) : fail("not found", 404);
  }
  const file = path.join(dir(), `${clean(p.get("slug"))}-${p.get("kind") === "icon" ? "icon" : "banner"}.webp`);
  if (!fs.existsSync(file)) return new Response("not found", { status: 404 });
  return new Response(new Uint8Array(fs.readFileSync(file)), { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff" } });
}
/** Turns one image into the banner and icon of a game. Automatic art never overwrites these. */
async function save(slug: string, buf: Buffer, credit: string) {
  if (!(await db().prepare("SELECT 1 FROM games WHERE slug=?").get(slug))) return fail("not found", 404);
  if (buf.length > 10_000_000 || buf.length < 100) return fail("Image must be under 10 MB");
  try {
    const { format } = await sharp(buf).metadata();
    if (!["png", "jpeg", "webp"].includes(format ?? "")) return fail("Use a PNG, JPEG or WebP image");
    fs.mkdirSync(dir(), { recursive: true });
    await sharp(buf).resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 80 }).toFile(path.join(dir(), `${slug}-banner.webp`));
    await sharp(buf).resize(128, 128, { fit: "cover" }).webp({ quality: 85 }).toFile(path.join(dir(), `${slug}-icon.webp`));
  } catch { return fail("That file is not a readable image"); }
  const url = `/api/v1/games/art?slug=${slug}&v=${Date.now()}`;
  await db().prepare("UPDATE games SET icon=?,banner=?,credit=? WHERE slug=?").run(url + "&kind=icon", url + "&kind=banner", credit, slug);
  return json({ ok: true });
}
/** Staff only: POST ?slug= with a raw PNG, JPEG or WebP body. */
export async function POST(req: NextRequest) {
  const u = await actor(req); if (!u || !isStaff(u)) return fail("forbidden", 403);
  return save(clean(req.nextUrl.searchParams.get("slug")), Buffer.from(await req.arrayBuffer()), "");
}
/** Staff only: { slug, url, source } takes one of the found choices. */
export async function PUT(req: NextRequest) {
  const u = await actor(req); if (!u || !isStaff(u)) return fail("forbidden", 403);
  const b = await body(req), url = str(b.url, 600);
  if (!isChoiceUrl(url)) return fail("That image source is not allowed");
  const r = await fetch(url, { headers: { "User-Agent": "ModPlatform" }, redirect: "error", signal: AbortSignal.timeout(20_000) }).catch(() => null);
  if (!r?.ok) return fail("Could not download that image", 502);
  return save(clean(str(b.slug, 80)), Buffer.from(await r.arrayBuffer()), str(b.source, 20));
}
