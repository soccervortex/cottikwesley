import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { db } from "./db";

export type User = { id: number; username: string; email: string; role: string; plan: string; bio: string; banned: number; hue: number; created_at: string };
const COOKIE = "mp_session";
const TTL = 30 * 24 * 3600;

export function hashPassword(pw: string) {
  const salt = crypto.randomBytes(16);
  return `scrypt$${salt.toString("hex")}$${crypto.scryptSync(pw, salt, 64).toString("hex")}`;
}
export function verifyPassword(pw: string, stored: string) {
  const [alg, s, h] = stored.split("$");
  if (alg !== "scrypt" || !s || !h) return false;
  const a = crypto.scryptSync(pw, Buffer.from(s, "hex"), 64), b = Buffer.from(h, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const sha = (t: string) => crypto.createHash("sha256").update(t).digest("hex");

export const adminNames = () => (process.env.ADMIN_USERNAMES || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);

export function createSession(userId: number) {
  const token = crypto.randomBytes(32).toString("hex");
  db().prepare("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)").run(sha(token), userId, Math.floor(Date.now() / 1000) + TTL);
  db().prepare("DELETE FROM sessions WHERE expires_at < ?").run(Math.floor(Date.now() / 1000));
  return token;
}
export const sessionCookie = (token: string) => ({ name: COOKIE, value: token, httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1", path: "/", maxAge: TTL });
export const clearCookie = () => ({ name: COOKIE, value: "", path: "/", maxAge: 0 });
export function destroySession(token?: string) { if (token) db().prepare("DELETE FROM sessions WHERE token_hash=?").run(sha(token)); }

function byToken(token?: string): User | null {
  if (!token) return null;
  const u = db().prepare(`SELECT u.id,u.username,u.email,u.role,u.plan,u.bio,u.banned,u.hue,u.created_at FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?`).get(sha(token), Math.floor(Date.now() / 1000)) as User | undefined;
  if (!u || u.banned) return null;
  if (adminNames().includes(u.username.toLowerCase()) && u.role !== "admin") { db().prepare("UPDATE users SET role='admin' WHERE id=?").run(u.id); u.role = "admin"; }
  return u;
}
/** Current user in server components. */
export function getUser(): User | null { return byToken(cookies().get(COOKIE)?.value); }
/** Current user in route handlers: session cookie, with an Origin check for state changing requests. */
export function userFromReq(req: NextRequest): User | null {
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    const o = req.headers.get("origin");
    if (o) { try { if (new URL(o).host !== (req.headers.get("x-forwarded-host") || req.headers.get("host"))) return null; } catch { return null; } }
  }
  return byToken(req.cookies.get(COOKIE)?.value);
}
export const isStaff = (u: User | null) => !!u && (u.role === "admin" || u.role === "mod");

const hits = new Map<string, number[]>();
/** Tiny in-memory rate limiter: true when allowed. */
export function allow(key: string, max: number, windowMs: number) {
  const now = Date.now(), arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
  if (arr.length >= max) { hits.set(key, arr); return false; }
  arr.push(now); hits.set(key, arr);
  if (hits.size > 5000) hits.clear();
  return true;
}
export const clientIp = (req: NextRequest) => (req.headers.get("x-forwarded-for") || "local").split(",")[0].trim();
