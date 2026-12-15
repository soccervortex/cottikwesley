import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { body, fail, json, str } from "@/lib/api";
import { sendVerification, validEmail } from "@/lib/accounts";
import { adminNames, allow, clientIp, createSession, hashPassword, sessionCookie } from "@/lib/auth";
export async function POST(req: NextRequest) {
  if (!allow("reg:" + clientIp(req), 10, 3600_000)) return fail("Too many attempts, try later", 429);
  const b = await body(req);
  const username = str(b.username, 30), email = str(b.email, 120).toLowerCase(), pw = typeof b.password === "string" ? b.password : "";
  if (!/^[A-Za-z0-9_-]{3,30}$/.test(username)) return fail("Username: 3-30 letters, numbers, - or _");
  if (!validEmail(email)) return fail("Enter a valid email");
  if (pw.length < 8 || pw.length > 200) return fail("Password needs 8 to 200 characters");
  if (["api", "admin", "root", "new", "me"].includes(username.toLowerCase()) && !adminNames().includes(username.toLowerCase())) return fail("That username is reserved");
  const d = db();
  if (await d.prepare("SELECT 1 FROM users WHERE username=? OR email=?").get(username, email)) return fail("Username or email already taken", 409);
  const hue = Math.floor(Math.random() * 360);
  const id = Number((await d.prepare("INSERT INTO users(username,email,password_hash,hue,role) VALUES(?,?,?,?,?)").run(username, email, hashPassword(pw), hue, adminNames().includes(username.toLowerCase()) ? "admin" : "user")).lastInsertRowid);
  void sendVerification(id, email, username);
  const res = json({ ok: true, username }, 201);
  res.cookies.set(sessionCookie(await createSession(id)));
  return res;
}
