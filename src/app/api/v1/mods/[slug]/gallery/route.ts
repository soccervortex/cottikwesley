import { NextRequest } from "next/server";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import sharp from "sharp";
import { db, FILES_DIR } from "@/lib/db";
import { actor, fail, json } from "@/lib/api";
import { allow } from "@/lib/auth";
import { modBySlug } from "@/lib/queries";
const MAX_IMAGES = 8;
const MAX_BYTES = 8 * 1024 * 1024;
/** POST raw image body (png, jpeg, webp or gif, max 8 MB). It is decoded, resized to at most 1920 px, stripped of metadata and stored as WebP. */
export async function POST(req: NextRequest, { params }: { params: { slug: string } }) {
  const u = await actor(req); if (!u) return fail("Log in first", 401);
  const m = await modBySlug(params.slug); if (!m) return fail("not found", 404);
  if (m.author_id !== u.id && u.role === "user") return fail("forbidden", 403);
  if (!allow("gal:" + u.id, 30, 3600_000)) return fail("Too many images, try later", 429);
  const n = (await db().prepare("SELECT COUNT(*) c FROM mod_images WHERE mod_id=?").get(m.id) as { c: number }).c;
  if (n >= MAX_IMAGES) return fail(`A mod can have at most ${MAX_IMAGES} gallery images`);
  const buf = Buffer.from(await req.arrayBuffer());
  if (buf.length < 100 || buf.length > MAX_BYTES) return fail("Image must be between 100 bytes and 8 MB");
  try {
    const img = sharp(buf, { limitInputPixels: 50_000_000, failOn: "error" });
    const meta = await img.metadata();
    if (!meta.format || !["png", "jpeg", "webp", "gif"].includes(meta.format)) return fail("Use a PNG, JPEG, WebP or GIF image");
    if ((meta.width ?? 0) < 200 || (meta.height ?? 0) < 120) return fail("Image must be at least 200x120 pixels");
    const out = await img.rotate().resize({ width: 1920, height: 1920, fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
    const file = crypto.randomBytes(16).toString("hex") + ".webp", dir = path.join(FILES_DIR, "gallery");
    fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, file), out.data);
    const id = Number((await db().prepare("INSERT INTO mod_images(mod_id,file,width,height) VALUES(?,?,?,?)").run(m.id, file, out.info.width, out.info.height)).lastInsertRowid);
    return json({ id, url: `/api/v1/gallery/${file}` }, 201);
  } catch { return fail("That file is not a valid image"); }
}
export async function DELETE(req: NextRequest, { params }: { params: { slug: string } }) {
  const u = await actor(req); if (!u) return fail("Log in first", 401);
  const m = await modBySlug(params.slug); if (!m) return fail("not found", 404);
  if (m.author_id !== u.id && u.role === "user") return fail("forbidden", 403);
  const r = await db().prepare("SELECT id,file FROM mod_images WHERE id=? AND mod_id=?").get(Number(req.nextUrl.searchParams.get("id")), m.id) as { id: number; file: string } | undefined;
  if (!r) return fail("not found", 404);
  await db().prepare("DELETE FROM mod_images WHERE id=?").run(r.id);
  try { fs.rmSync(path.join(FILES_DIR, "gallery", path.basename(r.file))); } catch {}
  return json({ ok: true });
}
