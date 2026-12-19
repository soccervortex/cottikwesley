import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { body, fail, json, str } from "@/lib/api";
import { allow, clientIp, userFromReq } from "@/lib/auth";
import { createTipCheckout } from "@/lib/stripe";
/** POST {creator, cents}: tip with 0% platform fee (Stripe Connect destination charge). Creators without Connect can still show a PayPal link (users.paypal_url). */
export async function POST(req: NextRequest) {
  if (!allow("tip:" + clientIp(req), 10, 3600_000)) return fail("Too many attempts", 429);
  const b = await body(req), cents = Math.round(Number(b.cents));
  if (!Number.isInteger(cents) || cents < 100 || cents > 100_000) return fail("Tip between 1 and 1000 EUR");
  const c = (await db().prepare("SELECT id,username,stripe_account,connect_ready FROM users WHERE username=?").get(str(b.creator, 40))) as { id: number; username: string; stripe_account: string | null; connect_ready: number } | undefined;
  if (!c || !c.stripe_account || !c.connect_ready) return fail("This creator has not enabled card tips. Look for their PayPal link.", 409);
  const me = await userFromReq(req), s = await createTipCheckout({ id: c.id, username: c.username, stripe_account: c.stripe_account }, cents, me?.id ?? null);
  if (!s.configured) return fail("Payments are not enabled yet", 501);
  return s.url ? json({ url: s.url }) : fail(s.error || "Checkout failed", 502);
}
