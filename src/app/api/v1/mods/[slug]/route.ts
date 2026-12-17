import { normalizeGithubUrl } from "@/lib/github";
import { NextRequest } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { actor, body, fail, json, str } from "@/lib/api";
import { db, FILES_DIR } from "@/lib/db";
import { depsOf, galleryOf, modBySlug, modDescription, versionsOf } from "@/lib/queries";
import { publicMod } from "@/lib/present";
import { CATEGORIES } from "@/lib/types";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest, { params }: { params: { slug: string } }) {
  const m = await modBySlug(params.slug);
  const u = await actor(req);
  if (!m || (m.status !== "approved" && !(u && (u.id === m.author_id || u.role !== "user")))) return fail("not found", 404);
  return json({ ...publicMod(m), gallery: [...m.gallery, ...(await galleryOf(m.id)).map((g) => g.url)], dependencies: await depsOf(m.id), description: await modDescription(m.id), versions: (await versionsOf(m.id)).map(({ file_path, ...v }) => v) });
}
export async function PATCH(req: NextRequest, { params }: { params: { slug: string } }) {
  const u = await actor(req); if (!u) return fail("Log in first", 401);
  const m = await modBySlug(params.slug); if (!m) return fail("not found", 404);
  if (m.author_id !== u.id && u.role === "user") return fail("forbidden", 403);
  const b = await body(req);
  const rawSrc = typeof b.source_url === "string" ? b.source_url.trim() : "";
  const gh = rawSrc && (/^https?:\/\/(www\.)?github\.com\//i.test(rawSrc) || /^[\w.-]+\/[\w.-]+$/.test(rawSrc)) ? normalizeGithubUrl(rawSrc) : rawSrc;
  if (gh === null || (gh && !/^https?:\/\//i.test(gh)) || gh.length > 200) return fail("Source URL must be a GitHub repository, for example https://github.com/owner/repo");
  const src = gh;
  const cat = str(b.category, 30) || m.category;
  if (!(CATEGORIES as readonly string[]).includes(cat)) return fail("Unknown category");
  const name = str(b.name, 80) || m.name;
  if (name.length < 3) return fail("Name needs at least 3 characters");
  await db().prepare("UPDATE mods SET name=?,summary=?,description=COALESCE(?,description),category=?,license=?,source_url=COALESCE(?,source_url),issues_url=COALESCE(?,issues_url),updated_at=datetime('now') WHERE id=?")
    .run(name, b.summary !== undefined ? str(b.summary, 200) : m.summary, b.description !== undefined ? str(b.description, 20000) : null, cat, str(b.license, 40) || m.license, b.source_url !== undefined ? src : null, b.issues_url !== undefined ? str(b.issues_url, 200) : null, m.id);
  return json({ ok: true });
}
export async function DELETE(req: NextRequest, { params }: { params: { slug: string } }) {
  const u = await actor(req); if (!u) return fail("Log in first", 401);
  const m = await modBySlug(params.slug); if (!m) return fail("not found", 404);
  if (m.author_id !== u.id && u.role === "user") return fail("forbidden", 403);
  const files = await db().prepare("SELECT file_path FROM versions WHERE mod_id=?").all(m.id) as { file_path: string | null }[];
  const imgs = await db().prepare("SELECT file FROM mod_images WHERE mod_id=?").all(m.id) as { file: string }[];
  await db().prepare("DELETE FROM mods WHERE id=?").run(m.id);
  for (const i of imgs) try { fs.rmSync(path.join(FILES_DIR, "gallery", path.basename(i.file))); } catch {}
  for (const f of files) if (f.file_path) try { fs.rmSync(f.file_path.replace(/final\.bin$/, ""), { recursive: true, force: true }); } catch {}
  return json({ ok: true });
}
