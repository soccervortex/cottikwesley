import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { db } from "./db";

export type User = { id: number; username: string; email: string; role: string; plan: string; bio: string; banned: number; hue: number; created_at: string; email_verified: number; exp?: number };
import { COOKIE_DOMAIN } from "./site";
const COOKIE = "mp_session";
const TTL = 365 * 24 * 3600;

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

export async function createSession(userId: number) {
  const token = crypto.randomBytes(32).toString("hex");
  await db().prepare("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)").run(sha(token), userId, Math.floor(Date.now() / 1000) + TTL);
  await db().prepare("DELETE FROM sessions WHERE expires_at < ?").run(Math.floor(Date.now() / 1000));
  return token;
}
export const sessionCookie = (token: string) => ({ name: COOKIE, value: token, httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1", path: "/", maxAge: TTL, ...(COOKIE_DOMAIN ? { domain: COOKIE_DOMAIN } : {}) });
export const clearCookie = () => ({ name: COOKIE, value: "", httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1", path: "/", maxAge: 0, ...(COOKIE_DOMAIN ? { domain: COOKIE_DOMAIN } : {}) });
export async function destroySession(token?: string) { if (token) await db().prepare("DELETE FROM sessions WHERE token_hash=?").run(sha(token)); }

async function byToken(token?: string): Promise<User | null> {
  if (!token) return null;
  const u = (await db().prepare(`SELECT s.expires_at AS exp,u.id,u.username,u.email,u.role,u.plan,u.bio,u.banned,u.hue,u.created_at,u.email_verified FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?`).get(sha(token), Math.floor(Date.now() / 1000))) as User | undefined;
  if (!u || u.banned) return null;
  // Sliding expiry: stay logged in as long as the site is used at least once in a while.
  const now = Math.floor(Date.now() / 1000);
  if ((u.exp ?? 0) - now < TTL - 24 * 3600) { await db().prepare("UPDATE sessions SET expires_at=? WHERE token_hash=?").run(now + TTL, sha(token)); }
  if (adminNames().includes(u.username.toLowerCase()) && u.role !== "admin") { await db().prepare("UPDATE users SET role='admin' WHERE id=?").run(u.id); u.role = "admin"; }
  return u;
}
/** Current user in server components. */
export async function getUser(): Promise<User | null> { return byToken(cookies().get(COOKIE)?.value); }
/** Current user in route handlers: session cookie, with an Origin check for state changing requests. */
export async function userFromReq(req: NextRequest): Promise<User | null> {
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
/** Client IP. Behind one reverse proxy the last X-Forwarded-For entry is the one the proxy added; earlier entries can be forged. */
export const clientIp = (req: NextRequest) => { const p = (req.headers.get("x-forwarded-for") || "").split(",").map((x) => x.trim()).filter(Boolean); return p[p.length - 1] || req.headers.get("x-real-ip") || "local"; };

const TOKEN_TTL = { verify: 48 * 3600, reset: 3600 } as const;
/** One time token with an expiry (verify: 48 h, reset: 1 h). Only the hash is stored. Older tokens of the same kind are invalidated. */
export async function createToken(userId: number, kind: keyof typeof TOKEN_TTL) {
  const token = crypto.randomBytes(32).toString("base64url"), now = Math.floor(Date.now() / 1000);
  await db().prepare("DELETE FROM auth_tokens WHERE expires_at<? OR (user_id=? AND kind=?)").run(now, userId, kind);
  await db().prepare("INSERT INTO auth_tokens(token_hash,user_id,kind,expires_at) VALUES(?,?,?,?)").run(sha(token), userId, kind, now + TOKEN_TTL[kind]);
  return token;
}
/** Checks and consumes a token. Returns the user id or null. */
export async function consumeToken(token: string, kind: keyof typeof TOKEN_TTL): Promise<number | null> {
  const h = sha(token), r = (await db().prepare("SELECT user_id FROM auth_tokens WHERE token_hash=? AND kind=? AND expires_at>?").get(h, kind, Math.floor(Date.now() / 1000))) as { user_id: number } | undefined;
  if (!r) return null;
  return (await db().prepare("DELETE FROM auth_tokens WHERE token_hash=?").run(h)).changes ? r.user_id : null;
}
export async function destroyUserSessions(userId: number) { await db().prepare("DELETE FROM sessions WHERE user_id=?").run(userId); }
