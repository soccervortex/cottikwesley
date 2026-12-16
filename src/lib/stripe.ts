import { SITE_URL } from "@/lib/site";

/** Stripe is optional. Everything stays disabled until STRIPE_SECRET_KEY and STRIPE_PRICE_PLUS are set. */
export const stripeEnabled = () => !!process.env.STRIPE_SECRET_KEY && !!process.env.STRIPE_PRICE_PLUS && !!process.env.STRIPE_WEBHOOK_SECRET;
export async function createCheckout(email: string) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!stripeEnabled() || !key) return { configured: false as const };
  const body = new URLSearchParams({ mode: "subscription", customer_email: email, "line_items[0][price]": process.env.STRIPE_PRICE_PLUS!, "line_items[0][quantity]": "1", success_url: SITE_URL + "/premium?plus=1", cancel_url: SITE_URL + "/premium" });
  const r = await fetch("https://api.stripe.com/v1/checkout/sessions", { method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/x-www-form-urlencoded" }, body });
  const j = await r.json();
  return { configured: true as const, url: j.url as string | undefined, error: j.error?.message as string | undefined };
}
