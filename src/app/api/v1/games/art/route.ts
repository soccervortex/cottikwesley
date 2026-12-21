import { NextRequest } from "next/server";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { db, FILES_DIR } from "@/lib/db";
import { actor, fail, json } from "@/lib/api";
import { isStaff } from "@/lib/auth";
export const dynamic = "force-dynamic";
const dir = () => path.join(FILES_DIR, "games");
const clean = (s: string | null) => (s || "").replace(/[^a-z0-9-]/g, "").slice(0, 80);

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams, file = path.join(dir(), `${clean(p.get("slug"))}-${p.get("kind") === "icon" ? "icon" : "banner"}.webp`);
  if (!fs.existsSync(file)) return new Response("not found", { status: 404 });
  return new Response(new Uint8Array(fs.readFileSync(file)), { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff" } });
}
/** Staff only: POST ?slug= with a raw PNG, JPEG or WebP body (max 5 MB). Sets both banner and icon; automatic art never overwrites it. */
export async function POST(req: NextRequest) {
  const u = await actor(req); if (!u || !isStaff(u)) return fail("forbidden", 403);
  const slug = clean(req.nextUrl.searchParams.get("slug"));
  if (!(await db().prepare("SELECT 1 FROM games WHERE slug=?").get(slug))) return fail("not found", 404);
  const buf = Buffer.from(await req.arrayBuffer());
  if (buf.length > 5_000_000 || buf.length < 100) return fail("Image must be under 5 MB");
  try {
    const { format } = await sharp(buf).metadata();
    if (!["png", "jpeg", "webp"].includes(format ?? "")) return fail("Use a PNG, JPEG or WebP image");
    fs.mkdirSync(dir(), { recursive: true });
    await sharp(buf).resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 80 }).toFile(path.join(dir(), `${slug}-banner.webp`));
    await sharp(buf).resize(128, 128, { fit: "cover" }).webp({ quality: 85 }).toFile(path.join(dir(), `${slug}-icon.webp`));
  } catch { return fail("That file is not a readable image"); }
  const url = `/api/v1/games/art?slug=${slug}&v=${Date.now()}`;
  await db().prepare("UPDATE games SET icon=?,banner=? WHERE slug=?").run(url + "&kind=icon", url + "&kind=banner", slug);
  return json({ ok: true });
}
