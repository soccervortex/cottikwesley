import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { fail, json } from "@/lib/api";
import { allow, userFromReq } from "@/lib/auth";
import { connectEnabled, onboardingLink, refreshStatus } from "@/lib/connect";
/** GET: payout status of the logged in creator. POST: start or continue Stripe onboarding, returns {url}. */
export async function GET(req: NextRequest) {
  const u = await userFromReq(req); if (!u) return fail("Log in first", 401);
  if (!connectEnabled()) return json({ enabled: false });
  const r = await db().prepare("SELECT stripe_account,connect_ready FROM users WHERE id=?").get(u.id) as { stripe_account: string | null; connect_ready: number };
  let ready = !!r.connect_ready;
  if (r.stripe_account && !ready) { try { ready = await refreshStatus(u.id); } catch {} }
  const payouts = await db().prepare("SELECT period,cents,status FROM payouts WHERE creator_id=? ORDER BY period DESC LIMIT 12").all(u.id);
  return json({ enabled: true, started: !!r.stripe_account, ready, payouts });
}
export async function POST(req: NextRequest) {
  const u = await userFromReq(req); if (!u) return fail("Log in first", 401);
  if (!connectEnabled()) return fail("Payouts are not available yet", 503);
  if (!allow("connect:" + u.id, 10, 3600_000)) return fail("Too many requests", 429);
  try {
    const acct = await db().prepare("SELECT stripe_account FROM users WHERE id=?").get(u.id) as { stripe_account: string | null };
    return json({ url: await onboardingLink({ id: u.id, email: u.email, username: u.username, stripe_account: acct.stripe_account }) });
  } catch (e) { return fail(e instanceof Error ? e.message : "Stripe error", 502); }
}
