import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { body, fail, json, str } from "@/lib/api";
import { userFromReq } from "@/lib/auth";
export async function PATCH(req: NextRequest) {
  const u = await userFromReq(req); if (!u) return fail("Log in first", 401);
  const b = await body(req);
  await db().prepare("UPDATE users SET bio=? WHERE id=?").run(str(b.bio, 300), u.id);
  return json({ ok: true });
}
