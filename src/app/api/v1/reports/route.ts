import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { actor, body, fail, json, str } from "@/lib/api";
import { allow } from "@/lib/auth";
const REASONS = ["malware", "stolen", "illegal", "spam", "abuse", "other"];
/** POST {type: mod|comment, id, reason, details} */
export async function POST(req: NextRequest) {
  const u = await actor(req); if (!u) return fail("Log in to report", 401);
  if (!allow("r:" + u.id, 10, 3600_000)) return fail("Too many reports", 429);
  const b = await body(req), id = Number(b.id), type = b.type === "comment" ? "comment" : "mod";
  if (!REASONS.includes(str(b.reason, 20))) return fail("Pick a reason");
  const ok = await db().prepare(type === "mod" ? "SELECT 1 FROM mods WHERE id=?" : "SELECT 1 FROM comments WHERE id=?").get(id);
  if (!ok) return fail("not found", 404);
  await db().prepare("INSERT INTO reports(target_type,target_id,reporter_id,reason,details) VALUES(?,?,?,?,?)").run(type, id, u.id, str(b.reason, 20), str(b.details, 1000));
  return json({ ok: true }, 201);
}
