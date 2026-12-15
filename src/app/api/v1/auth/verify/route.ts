import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { body, fail, json } from "@/lib/api";
import { allow, clientIp, consumeToken } from "@/lib/auth";
export async function POST(req: NextRequest) {
  if (!allow("verify:" + clientIp(req), 20, 3600_000)) return fail("Too many attempts, try later", 429);
  const t = (await body(req)).token, uid = typeof t === "string" ? await consumeToken(t.slice(0, 100), "verify") : null;
  if (!uid) return fail("This confirmation link is invalid or has expired.", 400);
  await db().prepare("UPDATE users SET email_verified=1 WHERE id=?").run(uid);
  return json({ ok: true });
}
