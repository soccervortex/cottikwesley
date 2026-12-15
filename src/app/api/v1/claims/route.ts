import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { body, fail, json, str } from "@/lib/api";
import { allow, userFromReq } from "@/lib/auth";
import { startClaim } from "@/lib/claims";
/** GET: my claims. POST {slug}: start a claim, returns the verification code to put in the original description. */
export async function GET(req: NextRequest) {
  const u = await userFromReq(req); if (!u) return fail("Log in first", 401);
  return json({ claims: await db().prepare("SELECT c.id,c.code,c.status,c.method,c.admin_note,c.created_at,m.slug,m.name FROM claims c JOIN mods m ON m.id=c.mod_id WHERE c.user_id=? ORDER BY c.id DESC LIMIT 50").all(u.id) });
}
export async function POST(req: NextRequest) {
  const u = await userFromReq(req); if (!u) return fail("Log in first", 401);
  if (!allow("claim:" + u.id, 20, 3600_000)) return fail("Too many requests", 429);
  const r = await startClaim(u.id, str((await body(req)).slug, 200));
  return "error" in r ? fail(r.error) : json(r);
}
