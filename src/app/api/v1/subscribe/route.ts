import { NextRequest } from "next/server";
import { fail, json } from "@/lib/api";
import { userFromReq } from "@/lib/auth";
import { createCheckout } from "@/lib/stripe";
/** Starts a Plus checkout for the logged in user. Returns 501 until Stripe keys are configured. */
export async function POST(req: NextRequest) {
  const u = await userFromReq(req); if (!u) return fail("Log in first", 401);
  // Checkout must never inherit a local/dev Host header. The public site URL is
  // the single source of truth for both success and cancel redirects.
  const r = await createCheckout(u.email);
  if (!r.configured) return fail("Payments are not enabled yet", 501);
  return r.url ? json(r) : fail(r.error || "Checkout failed", 502);
}
