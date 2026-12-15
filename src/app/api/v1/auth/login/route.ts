import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { body, fail, json, str } from "@/lib/api";
import { allow, clientIp, createSession, hashPassword, sessionCookie, verifyPassword } from "@/lib/auth";
const DUMMY = hashPassword("dummy-password");
export async function POST(req: NextRequest) {
  if (!allow("login:" + clientIp(req), 15, 600_000)) return fail("Too many attempts, try again in a few minutes", 429);
  const b = await body(req);
  const id = str(b.identifier, 120), pw = typeof b.password === "string" ? b.password : "";
  if (id && !allow("loginid:" + id.toLowerCase(), 10, 900_000)) return fail("Too many attempts for this account, try again later", 429);
  const u = await db().prepare("SELECT id,username,password_hash,banned FROM users WHERE username=? OR email=?").get(id, id) as { id: number; username: string; password_hash: string; banned: number } | undefined;
  if (!u) verifyPassword(pw, DUMMY);
  if (!u || u.banned || !verifyPassword(pw, u.password_hash)) return fail("Wrong username or password", 401);
  const res = json({ ok: true, username: u.username });
  res.cookies.set(sessionCookie(await createSession(u.id)));
  return res;
}
