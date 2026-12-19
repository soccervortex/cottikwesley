import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { body, fail, json, str } from "@/lib/api";
import { normalizeGithubProfile } from "@/lib/github";
import { userFromReq } from "@/lib/auth";
export async function PATCH(req: NextRequest) {
  const u = await userFromReq(req); if (!u) return fail("Log in first", 401);
  const b = await body(req);
  if (b.github !== undefined) {
    const g = normalizeGithubProfile(typeof b.github === "string" ? b.github : "");
    if (g === null) return fail("GitHub link must look like https://github.com/name or https://github.com/owner/repo");
    await db().prepare("UPDATE users SET external_url=? WHERE id=?").run(g, u.id);
  }
  if (b.paypal !== undefined) {
    const raw = typeof b.paypal === "string" ? b.paypal.trim() : "", m = /^(?:https?:\/\/)?(?:www\.)?(?:paypal\.me|paypal\.com\/paypalme)\/([A-Za-z0-9._-]{2,40})(?:\/\d+(?:\.\d+)?[A-Za-z]{0,3})?\/?$/.exec(raw);
    if (raw && !m) return fail("PayPal link must look like https://paypal.me/yourname");
    await db().prepare("UPDATE users SET paypal_url=? WHERE id=?").run(m ? `https://www.paypal.com/paypalme/${m[1]}` : "", u.id);
  }
  if (b.bio !== undefined) await db().prepare("UPDATE users SET bio=? WHERE id=?").run(str(b.bio, 300), u.id);
  return json({ ok: true });
}
