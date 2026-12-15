import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { body, fail, json } from "@/lib/api";
import { allow, clientIp, consumeToken, destroyUserSessions, hashPassword } from "@/lib/auth";
export async function POST(req: NextRequest) {
  if (!allow("reset:" + clientIp(req), 10, 3600_000)) return fail("Too many attempts, try later", 429);
  const b = await body(req), token = typeof b.token === "string" ? b.token.slice(0, 100) : "", pw = typeof b.password === "string" ? b.password : "";
  if (pw.length < 8 || pw.length > 200) return fail("Password needs 8 to 200 characters");
  const uid = await consumeToken(token, "reset");
  if (!uid) return fail("This reset link is invalid or has expired. Request a new one.", 400);
  await db().prepare("UPDATE users SET password_hash=?, email_verified=1 WHERE id=?").run(hashPassword(pw), uid);
  await destroyUserSessions(uid);
  return json({ ok: true });
}
