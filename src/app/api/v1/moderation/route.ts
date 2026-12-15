import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { actor, body, fail, json, str } from "@/lib/api";
import { isStaff } from "@/lib/auth";
import { modBySlug } from "@/lib/queries";
import { publicMod } from "@/lib/present";
export const dynamic = "force-dynamic";
export function GET(req: NextRequest) {
  const u = actor(req); if (!isStaff(u)) return fail("unauthorized", 401);
  const pending = db().prepare("SELECT slug FROM mods WHERE status='pending' ORDER BY id").all() as { slug: string }[];
  const reports = db().prepare("SELECT * FROM reports WHERE status='open' ORDER BY id DESC LIMIT 100").all();
  return json({ queue: pending.map((p) => publicMod(modBySlug(p.slug)!)), reports });
}
/** PATCH {slug, approve, reason?} | {report: id, resolve: true, hide?: true} | {ban: username} */
export async function PATCH(req: NextRequest) {
  const u = actor(req); if (!isStaff(u)) return fail("unauthorized", 401);
  const b = await body(req), d = db();
  if (b.report) {
    const r = d.prepare("SELECT * FROM reports WHERE id=?").get(Number(b.report)) as { target_type: string; target_id: number } | undefined;
    if (!r) return fail("not found", 404);
    if (b.hide) { if (r.target_type === "comment") d.prepare("UPDATE comments SET hidden=1 WHERE id=?").run(r.target_id); else d.prepare("UPDATE mods SET status='rejected',reject_reason='Removed after a report' WHERE id=?").run(r.target_id); }
    d.prepare("UPDATE reports SET status=? WHERE id=?").run(b.hide ? "actioned" : "dismissed", Number(b.report));
    return json({ ok: true });
  }
  if (b.ban) {
    if (u!.role !== "admin") return fail("admins only", 403);
    d.prepare("UPDATE users SET banned=1 WHERE username=? AND role='user'").run(str(b.ban, 40));
    return json({ ok: true });
  }
  const m = modBySlug(str(b.slug, 80)); if (!m) return fail("not found", 404);
  d.prepare("UPDATE mods SET status=?,reject_reason=? WHERE id=?").run(b.approve ? "approved" : "rejected", b.approve ? "" : str(b.reason, 300) || "Does not meet the guidelines", m.id);
  return json(publicMod(modBySlug(m.slug)!));
}
