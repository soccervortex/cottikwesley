import crypto from "node:crypto";
import { SITE_URL } from "@/lib/site";

export const PLUS_PRICE_CENTS = 500;
/** Stripe works in test mode with sk_test_ keys. Plus needs the secret key and the webhook secret; STRIPE_PRICE_PLUS is optional (without it a 5 EUR monthly price is created inline). */
export const stripeEnabled = () => !!process.env.STRIPE_SECRET_KEY && !!process.env.STRIPE_WEBHOOK_SECRET;
export const testMode = () => (process.env.STRIPE_SECRET_KEY || "").startsWith("sk_test_");

export async function stripeApi(method: "GET" | "POST", path: string, form?: Record<string, string>, idem?: string) {
  const r = await fetch("https://api.stripe.com/v1" + path, { method, headers: { Authorization: "Bearer " + process.env.STRIPE_SECRET_KEY, ...(form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}), ...(idem ? { "Idempotency-Key": idem } : {}) }, body: form ? new URLSearchParams(form) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.error?.message || `Stripe ${r.status}`);
  return j;
}
const session = async (form: Record<string, string>) => {
  try { const j = await stripeApi("POST", "/checkout/sessions", form); return { configured: true as const, url: j.url as string | undefined, id: j.id as string | undefined, error: undefined as string | undefined }; }
  catch (e) { return { configured: true as const, url: undefined, id: undefined, error: e instanceof Error ? e.message : "Checkout failed" }; }
};
const oneTime = (name: string, cents: number) => ({ "line_items[0][price_data][currency]": "eur", "line_items[0][price_data][unit_amount]": String(cents), "line_items[0][price_data][product_data][name]": name, "line_items[0][quantity]": "1" });

/** Plus checkout. The user id travels in client_reference_id and metadata so the webhook never has to guess from an e-mail address. */
export async function createCheckout(user: { id: number; email: string }) {
  if (!stripeEnabled()) return { configured: false as const };
  const price: Record<string, string> = process.env.STRIPE_PRICE_PLUS ? { "line_items[0][price]": process.env.STRIPE_PRICE_PLUS, "line_items[0][quantity]": "1" }
    : { "line_items[0][price_data][currency]": "eur", "line_items[0][price_data][unit_amount]": String(PLUS_PRICE_CENTS), "line_items[0][price_data][recurring][interval]": "month", "line_items[0][price_data][product_data][name]": "ModPlatform Plus", "line_items[0][quantity]": "1" };
  return session({ mode: "subscription", customer_email: user.email, client_reference_id: String(user.id), "metadata[user_id]": String(user.id), "subscription_data[metadata][user_id]": String(user.id), ...price, success_url: SITE_URL + "/premium?plus=1", cancel_url: SITE_URL + "/premium" });
}
/** Tip with 0% platform fee: a destination charge straight to the creator's connected account (no application fee). */
export async function createTipCheckout(creator: { id: number; username: string; stripe_account: string }, cents: number, fromUser: number | null) {
  if (!process.env.STRIPE_SECRET_KEY) return { configured: false as const };
  return session({ mode: "payment", ...oneTime(`Tip for ${creator.username}`, cents), "payment_intent_data[transfer_data][destination]": creator.stripe_account, "payment_intent_data[metadata][kind]": "tip", "metadata[kind]": "tip", "metadata[creator_id]": String(creator.id), "metadata[from_user]": String(fromUser ?? ""), success_url: `${SITE_URL}/creators/${encodeURIComponent(creator.username)}?tip=thanks`, cancel_url: `${SITE_URL}/creators/${encodeURIComponent(creator.username)}` });
}
/** Bounty pledge: charged to the platform account and held there until the bounty is accepted (escrow-like). */
export async function createPledgeCheckout(pledgeId: number, bountyId: number, cents: number, title: string) {
  if (!process.env.STRIPE_SECRET_KEY) return { configured: false as const };
  return session({ mode: "payment", ...oneTime(`Bounty: ${title.slice(0, 80)}`, cents), "metadata[kind]": "bounty_pledge", "metadata[pledge_id]": String(pledgeId), "payment_intent_data[metadata][kind]": "bounty_pledge", "payment_intent_data[metadata][pledge_id]": String(pledgeId), success_url: `${SITE_URL}/bounties/${bountyId}?pledged=1`, cancel_url: `${SITE_URL}/bounties/${bountyId}` });
}

/** Verifies the Stripe-Signature header (HMAC-SHA256 over "t.payload", constant time, 10 minute tolerance). */
export function verifyStripeSignature(raw: string, header: string, secret: string, nowSec = Date.now() / 1000, toleranceSec = 600): boolean {
  const parts = header.split(",").map((x) => x.trim().split("=")), t = parts.find((x) => x[0] === "t")?.[1], sigs = parts.filter((x) => x[0] === "v1" && x[1]).map((x) => x[1]);
  if (!t || !sigs.length || !Number.isFinite(Number(t)) || Math.abs(nowSec - Number(t)) > toleranceSec) return false;
  const exp = Buffer.from(crypto.createHmac("sha256", secret).update(`${t}.${raw}`).digest("hex"));
  return sigs.reduce((m, v) => { const b = Buffer.from(v); return (b.length === exp.length && crypto.timingSafeEqual(b, exp)) || m; }, false);
}
