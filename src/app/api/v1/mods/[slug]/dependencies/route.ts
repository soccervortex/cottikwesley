import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { actor, body, fail, json, str } from "@/lib/api";
import { modBySlug } from "@/lib/queries";
/** POST {dep: slug, kind: "required"|"optional"} adds or updates a dependency. DELETE ?dep=slug removes it. */
export async function POST(req: NextRequest, { params }: { params: { slug: string } }) {
  const u = await actor(req); if (!u) return fail("Log in first", 401);
  const m = await modBySlug(params.slug); if (!m) return fail("not found", 404);
  if (m.author_id !== u.id && u.role === "user") return fail("forbidden", 403);
  const b = await body(req), dep = await modBySlug(str(b.dep, 80)), kind = b.kind === "optional" ? "optional" : "required";
  if (!dep || dep.status !== "approved") return fail("That mod does not exist or is not published");
  if (dep.id === m.id) return fail("A mod cannot depend on itself");
  if (dep.game_slug !== m.game_slug) return fail("A dependency must be for the same game");
  if ((await db().prepare("SELECT COUNT(*) c FROM mod_deps WHERE mod_id=?").get(m.id) as { c: number }).c >= 30) return fail("At most 30 dependencies");
  await db().prepare("INSERT INTO mod_deps(mod_id,dep_id,kind) VALUES(?,?,?) ON CONFLICT(mod_id,dep_id) DO UPDATE SET kind=excluded.kind").run(m.id, dep.id, kind);
  return json({ ok: true }, 201);
}
export async function DELETE(req: NextRequest, { params }: { params: { slug: string } }) {
  const u = await actor(req); if (!u) return fail("Log in first", 401);
  const m = await modBySlug(params.slug); if (!m) return fail("not found", 404);
  if (m.author_id !== u.id && u.role === "user") return fail("forbidden", 403);
  const dep = await modBySlug(req.nextUrl.searchParams.get("dep") || "");
  if (dep) await db().prepare("DELETE FROM mod_deps WHERE mod_id=? AND dep_id=?").run(m.id, dep.id);
  return json({ ok: true });
}
