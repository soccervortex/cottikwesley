import { NextRequest } from "next/server";
import { fail, json } from "@/lib/api";
import { allow, userFromReq } from "@/lib/auth";
import { sendVerification } from "@/lib/accounts";
export async function POST(req: NextRequest) {
  const u = await userFromReq(req); if (!u) return fail("Log in first", 401);
  if (u.email_verified) return json({ ok: true, already: true });
  if (!allow("resend:" + u.id, 3, 3600_000)) return fail("Too many requests, try later", 429);
  await sendVerification(u.id, u.email, u.username);
  return json({ ok: true });
}
