import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { allow, clientIp } from "@/lib/auth";
import { body, fail, json, str } from "@/lib/api";
export async function POST(req: NextRequest) {
  if (!allow("w:" + clientIp(req), 5, 3600_000)) return fail("Too many requests", 429);
  const email = str((await body(req)).email, 120).toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail("Enter a valid email");
  await db().prepare("INSERT OR IGNORE INTO waitlist(email) VALUES(?)").run(email);
  return json({ ok: true });
}
