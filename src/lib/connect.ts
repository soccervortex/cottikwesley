import { db } from "./db";
import { siteUrl } from "./mail";
import { splitRevenue } from "./revenue";

/** Stripe Connect (Express accounts) for creator payouts. Everything is off until STRIPE_SECRET_KEY exists.
 *  Not tested against the live Stripe API (no key available during development): try it in test mode first. */
/** Payments stay off until all three keys exist, so nothing can be charged or paid out by accident. */
export const connectEnabled = () => !!process.env.STRIPE_SECRET_KEY && !!process.env.STRIPE_PRICE_PLUS && !!process.env.STRIPE_WEBHOOK_SECRET;
export const MIN_PAYOUT_CENTS = Number(process.env.MIN_PAYOUT_CENTS || 1000);

async function stripe(method: "GET" | "POST", path: string, form?: Record<string, string>, idem?: string) {
  const r = await fetch("https://api.stripe.com/v1" + path, { method, headers: { Authorization: "Bearer " + process.env.STRIPE_SECRET_KEY, ...(form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}), ...(idem ? { "Idempotency-Key": idem } : {}) }, body: form ? new URLSearchParams(form) : undefined, signal: AbortSignal.timeout(20000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.error?.message || `Stripe ${r.status}`);
  return j;
}

type U = { id: number; email: string; username: string; stripe_account: string | null };
/** Creates the connected account when needed and returns a one time onboarding URL. */
export async function onboardingLink(u: U): Promise<string> {
  let acct = u.stripe_account;
  if (!acct) {
    const a = await stripe("POST", "/accounts", { type: "express", business_type: "individual", email: u.email, "business_profile[url]": `${siteUrl()}/creators/${encodeURIComponent(u.username)}`, "settings[payouts][schedule][interval]": "monthly", "settings[payouts][schedule][monthly_anchor]": "1", "capabilities[transfers][requested]": "true", "metadata[user_id]": String(u.id) }, `acct-user-${u.id}`);
    acct = a.id as string;
    await db().prepare("UPDATE users SET stripe_account=? WHERE id=?").run(acct, u.id);
  }
  const l = await stripe("POST", "/account_links", { account: acct!, type: "account_onboarding", refresh_url: `${siteUrl()}/settings?connect=refresh`, return_url: `${siteUrl()}/settings?connect=return` });
  return l.url as string;
}
/** Reads the account from Stripe and stores whether payouts can be sent. */
export async function refreshStatus(userId: number): Promise<boolean> {
  const u = (await db().prepare("SELECT stripe_account FROM users WHERE id=?").get(userId)) as { stripe_account: string | null } | undefined;
  if (!u?.stripe_account) return false;
  const a = await stripe("GET", `/accounts/${u.stripe_account}`);
  const ready = !!(a.payouts_enabled && a.details_submitted);
  await db().prepare("UPDATE users SET connect_ready=? WHERE id=?").run(ready ? 1 : 0, userId);
  return ready;
}
export async function markAccountUpdated(acct: { id?: string; payouts_enabled?: boolean; details_submitted?: boolean }) {
  if (acct.id) await db().prepare("UPDATE users SET connect_ready=? WHERE stripe_account=?").run(acct.payouts_enabled && acct.details_submitted ? 1 : 0, acct.id);
}

/** Splits a pool (cents of Plus revenue for a month, YYYY-MM) over creators by downloads of their Plus mods that month. Idempotent per creator and period. */
export async function computePeriod(period: string, poolCents: number) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period) || !Number.isInteger(poolCents) || poolCents <= 0) throw new Error("period must be YYYY-MM and pool a positive number of cents");
  const rows = await db().prepare(`SELECT m.author_id AS id, SUM(s.count) AS n FROM download_stats s JOIN mods m ON m.id=s.mod_id WHERE m.premium=1 AND m.status='approved' AND substr(s.day,1,7)=? GROUP BY m.author_id`).all(period) as { id: number; n: number }[];
  const total = rows.reduce((a, r) => a + r.n, 0);
  if (!total) return [];
  const out: { creator: number; cents: number }[] = [];
  for (const r of rows) {
    const share = splitRevenue(Math.floor((poolCents * r.n) / total), r.n);
    await db().prepare("INSERT INTO payouts(creator_id,period,cents) VALUES(?,?,?) ON CONFLICT(creator_id,period) DO NOTHING").run(r.id, period, share.creator);
    out.push({ creator: r.id, cents: share.creator });
  }
  return out;
}
/** Sends pending payouts to creators whose account is ready and whose total reaches the minimum. The idempotency key makes a rerun safe. */
export async function runPayouts() {
  const res: { id: number; status: string; error?: string }[] = [];
  const rows = await db().prepare(`SELECT p.id,p.cents,p.period,u.stripe_account,u.connect_ready FROM payouts p JOIN users u ON u.id=p.creator_id WHERE p.status='pending'`).all() as { id: number; cents: number; period: string; stripe_account: string | null; connect_ready: number }[];
  for (const p of rows) {
    if (!p.stripe_account || !p.connect_ready) { res.push({ id: p.id, status: "waiting for onboarding" }); continue; }
    if (p.cents < MIN_PAYOUT_CENTS) { res.push({ id: p.id, status: "below minimum" }); continue; }
    try {
      const t = await stripe("POST", "/transfers", { amount: String(p.cents), currency: "eur", destination: p.stripe_account, description: `ModPlatform payout ${p.period}`, "metadata[payout_id]": String(p.id) }, `payout-${p.id}`);
      await db().prepare("UPDATE payouts SET status='paid', transfer_id=? WHERE id=?").run(t.id, p.id);
      res.push({ id: p.id, status: "paid" });
    } catch (e) { res.push({ id: p.id, status: "failed", error: e instanceof Error ? e.message : "error" }); }
  }
  return res;
}
