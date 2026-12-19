import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { actor, body, fail, json } from "@/lib/api";
import { isStaff } from "@/lib/auth";
import { runScan } from "@/lib/scan";
/** Staff: GET lists versions waiting for review. POST {versionId, action: approve|reject|rescan}. */
export async function GET(req: NextRequest) {
  const u = await actor(req); if (!u || !isStaff(u)) return fail("forbidden", 403);
  return json({ items: await db().prepare("SELECT v.id,m.slug,v.version,v.scan_status,s.static_findings,s.vt_state,s.vt_malicious FROM versions v JOIN mods m ON m.id=v.mod_id LEFT JOIN version_scans s ON s.version_id=v.id WHERE v.scan_status<>'clean' ORDER BY v.id DESC LIMIT 100").all() });
}
export async function POST(req: NextRequest) {
  const u = await actor(req); if (!u || !isStaff(u)) return fail("forbidden", 403);
  const b = await body(req), id = Number(b.versionId);
  if (!Number.isInteger(id) || !(await db().prepare("SELECT 1 FROM versions WHERE id=?").get(id))) return fail("version not found", 404);
  if (b.action === "rescan") { await db().prepare("UPDATE versions SET scan_status='pending' WHERE id=?").run(id); void runScan(id); return json({ ok: true }); }
  const st = b.action === "approve" ? "clean" : b.action === "reject" ? "flagged" : "";
  if (!st) return fail("action must be approve, reject or rescan");
  await db().tx(async () => { await db().prepare("UPDATE versions SET scan_status=? WHERE id=?").run(st, id); await db().prepare("UPDATE version_scans SET status=?,level=?,finished_at=mp_now() WHERE version_id=?").run(st, st === "clean" ? "basic" : "none", id); });
  return json({ ok: true });
}
