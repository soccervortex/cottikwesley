import { NextRequest } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { db, FILES_DIR } from "@/lib/db";
import { actor, fail, json } from "@/lib/api";
import { modBySlug } from "@/lib/queries";
const TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
/** POST raw image body (png, jpeg or webp, max 2 MB). */
export async function POST(req: NextRequest, { params }: { params: { slug: string } }) {
  const u = await actor(req); if (!u) return fail("Log in first", 401);
  const m = await modBySlug(params.slug); if (!m) return fail("not found", 404);
  if (m.author_id !== u.id && u.role === "user") return fail("forbidden", 403);
  const ext = TYPES[(req.headers.get("content-type") || "").split(";")[0]];
  if (!ext) return fail("Use a PNG, JPEG or WebP image");
  const buf = Buffer.from(await req.arrayBuffer());
  if (buf.length > 2_000_000 || buf.length < 100) return fail("Image must be under 2 MB");
  const dir = path.join(FILES_DIR, "icons"); fs.mkdirSync(dir, { recursive: true });
  const file = `${m.id}.${ext}`; fs.writeFileSync(path.join(dir, file), buf);
  await db().prepare("UPDATE mods SET icon_file=? WHERE id=?").run(file, m.id);
  return json({ ok: true });
}
