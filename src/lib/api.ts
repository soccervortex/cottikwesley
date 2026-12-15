import { NextRequest, NextResponse } from "next/server";
import { db } from "./db";
import { userFromReq, hashPassword, type User } from "./auth";
import crypto from "node:crypto";

export const json = (d: unknown, status = 200) => NextResponse.json(d, { status });
export const fail = (error: string, status = 400) => json({ error }, status);
/** Legacy static bearer token (API_TOKEN). Acts as a service account with moderator rights. */
export function authed(req: NextRequest) {
  const t = (req.headers.get("authorization") || "").replace(/^Bearer /, "");
  const want = process.env.API_TOKEN || (process.env.NODE_ENV === "production" ? "" : "devtoken");
  if (!t || !want || t.length !== want.length) return false;
  return crypto.timingSafeEqual(Buffer.from(t), Buffer.from(want));
}
export const unauthorized = () => fail("unauthorized", 401);

/** The service account user that owns content created through the legacy token. */
export async function serviceUser(): Promise<User> {
  const d = db();
  let u = (await d.prepare("SELECT id,username,email,role,plan,bio,banned,hue,created_at,email_verified FROM users WHERE username='api'").get()) as User | undefined;
  if (!u) {
    await d.prepare("INSERT INTO users(username,email,password_hash,role,bio) VALUES('api','api@localhost.invalid',?, 'mod','Service account for API uploads') ON CONFLICT DO NOTHING").run("x$" + crypto.randomBytes(8).toString("hex"));
    u = (await d.prepare("SELECT id,username,email,role,plan,bio,banned,hue,created_at,email_verified FROM users WHERE username='api'").get()) as User;
  }
  return u;
}
/** Resolves the caller: session user, or the service account when the legacy bearer token is valid. */
export async function actor(req: NextRequest): Promise<User | null> {
  return (await userFromReq(req)) ?? (authed(req) ? { ...(await serviceUser()), role: "admin" } : null);
}
export { hashPassword };
export async function body<T = Record<string, unknown>>(req: NextRequest): Promise<T> {
  try { return (await req.json()) as T; } catch { return {} as T; }
}
export const str = (v: unknown, max = 5000) => (typeof v === "string" ? v.trim().slice(0, max) : "");
