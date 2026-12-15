import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { body, json, str, fail } from "@/lib/api";
import { allow, clientIp } from "@/lib/auth";
import { sendReset, validEmail } from "@/lib/accounts";
/** Always answers the same way so it cannot be used to find out which emails have an account. */
export async function POST(req: NextRequest) {
  const email = str((await body(req)).email, 120).toLowerCase();
  if (!allow("forgot-ip:" + clientIp(req), 8, 3600_000) || !allow("forgot:" + email, 3, 3600_000)) return fail("Too many requests, try again later", 429);
  if (validEmail(email)) {
    const u = await db().prepare("SELECT id,username,email FROM users WHERE email=? AND banned=0 AND imported=0").get(email) as { id: number; username: string; email: string } | undefined;
    if (u) void sendReset(u.id, u.email, u.username);
  }
  return json({ ok: true });
}
