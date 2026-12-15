import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { actor, body, fail, json, str } from "@/lib/api";
import { allow } from "@/lib/auth";
import { modBySlug } from "@/lib/queries";
export async function POST(req: NextRequest, { params }: { params: { slug: string } }) {
  const u = await actor(req); if (!u) return fail("Log in to comment", 401);
  if (!allow("c:" + u.id, 8, 60_000)) return fail("Slow down a little", 429);
  const m = await modBySlug(params.slug); if (!m || m.status !== "approved") return fail("not found", 404);
  const text = str((await body(req)).body, 2000);
  if (text.length < 2) return fail("Write something first");
  const id = Number((await db().prepare("INSERT INTO comments(mod_id,user_id,body) VALUES(?,?,?)").run(m.id, u.id, text)).lastInsertRowid);
  return json({ id }, 201);
}
export async function DELETE(req: NextRequest, { params }: { params: { slug: string } }) {
  const u = await actor(req); if (!u) return fail("Log in first", 401);
  const m = await modBySlug(params.slug); if (!m) return fail("not found", 404);
  const id = Number(req.nextUrl.searchParams.get("id"));
  const c = await db().prepare("SELECT user_id FROM comments WHERE id=? AND mod_id=?").get(id, m.id) as { user_id: number } | undefined;
  if (!c) return fail("not found", 404);
  if (c.user_id !== u.id && u.id !== m.author_id && u.role === "user") return fail("forbidden", 403);
  await db().prepare("UPDATE comments SET hidden=1 WHERE id=?").run(id);
  return json({ ok: true });
}
