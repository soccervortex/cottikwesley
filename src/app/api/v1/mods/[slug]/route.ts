import { NextRequest } from "next/server";
import fs from "node:fs";
import { actor, body, fail, json, str } from "@/lib/api";
import { db } from "@/lib/db";
import { modBySlug, modDescription, versionsOf } from "@/lib/queries";
import { publicMod } from "@/lib/present";
import { CATEGORIES } from "@/lib/types";
export const dynamic = "force-dynamic";
export function GET(req: NextRequest, { params }: { params: { slug: string } }) {
  const m = modBySlug(params.slug);
  const u = actor(req);
  if (!m || (m.status !== "approved" && !(u && (u.id === m.author_id || u.role !== "user")))) return fail("not found", 404);
  return json({ ...publicMod(m), description: modDescription(m.id), versions: versionsOf(m.id).map(({ file_path, ...v }) => v) });
}
export async function PATCH(req: NextRequest, { params }: { params: { slug: string } }) {
  const u = actor(req); if (!u) return fail("Log in first", 401);
  const m = modBySlug(params.slug); if (!m) return fail("not found", 404);
  if (m.author_id !== u.id && u.role === "user") return fail("forbidden", 403);
  const b = await body(req);
  const cat = str(b.category, 30) || m.category;
  if (!(CATEGORIES as readonly string[]).includes(cat)) return fail("Unknown category");
  const name = str(b.name, 80) || m.name;
  if (name.length < 3) return fail("Name needs at least 3 characters");
  db().prepare("UPDATE mods SET name=?,summary=?,description=COALESCE(?,description),category=?,license=?,source_url=?,issues_url=?,updated_at=datetime('now') WHERE id=?")
    .run(name, b.summary !== undefined ? str(b.summary, 200) : m.summary, b.description !== undefined ? str(b.description, 20000) : null, cat, str(b.license, 40) || m.license, b.source_url !== undefined ? str(b.source_url, 200) : "", b.issues_url !== undefined ? str(b.issues_url, 200) : "", m.id);
  return json({ ok: true });
}
export function DELETE(req: NextRequest, { params }: { params: { slug: string } }) {
  const u = actor(req); if (!u) return fail("Log in first", 401);
  const m = modBySlug(params.slug); if (!m) return fail("not found", 404);
  if (m.author_id !== u.id && u.role === "user") return fail("forbidden", 403);
  const files = db().prepare("SELECT file_path FROM versions WHERE mod_id=?").all(m.id) as { file_path: string | null }[];
  db().prepare("DELETE FROM mods WHERE id=?").run(m.id);
  for (const f of files) if (f.file_path) try { fs.rmSync(f.file_path.replace(/final\.bin$/, ""), { recursive: true, force: true }); } catch {}
  return json({ ok: true });
}
