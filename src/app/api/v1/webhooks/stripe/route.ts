import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { json } from "@/lib/api";
import { markAccountUpdated } from "@/lib/connect";
import { verifyStripeSignature } from "@/lib/stripe";
/** Verifies the signature (HMAC, 10 minute window) and makes every event idempotent by storing its id (replays are acknowledged and ignored).
 *  The id is stored in the same transaction as the effects, so a failed handler is retried by Stripe instead of being lost. */
export async function POST(req: NextRequest) {
  const raw = await req.text(), secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return json({ error: "webhook not configured" }, 503);
  if (!verifyStripeSignature(raw, req.headers.get("stripe-signature") || "", secret)) return json({ error: "bad signature" }, 401);
  let ev: any;
  try { ev = JSON.parse(raw || "{}"); } catch { return json({ error: "invalid json" }, 400); }
  if (!ev || typeof ev !== "object" || typeof ev.id !== "string" || typeof ev.type !== "string") return json({ error: "invalid event" }, 400);
  const d = db();
  try {
    const dup = await d.tx(async () => {
      const ins = await d.prepare("INSERT INTO stripe_events(id,type) VALUES(?,?) ON CONFLICT DO NOTHING").run(ev.id, ev.type);
      if (!ins.changes) return true;
      await handle(ev);
      return false;
    });
    return json({ received: ev.type, duplicate: dup });
  } catch (e) { console.error("[stripe] webhook handler failed:", e); return json({ error: "handler failed" }, 500); }
}
async function setPlan(userId: number, plan: "plus" | "free", status: string, customer?: string | null, sub?: string | null) {
  const d = db();
  await d.prepare("UPDATE users SET plan=? WHERE id=?").run(plan, userId);
  await d.prepare("INSERT INTO subscriptions(user_id,status,stripe_customer,stripe_subscription) VALUES(?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET status=excluded.status,stripe_customer=COALESCE(excluded.stripe_customer,subscriptions.stripe_customer),stripe_subscription=COALESCE(excluded.stripe_subscription,subscriptions.stripe_subscription),updated_at=mp_now()").run(userId, status, customer ?? null, sub ?? null);
}
const byCustomer = async (c?: string) => c ? ((await db().prepare("SELECT user_id FROM subscriptions WHERE stripe_customer=?").get(c)) as { user_id: number } | undefined)?.user_id : undefined;
async function handle(ev: any) {
  const d = db(), o = ev.data?.object ?? {};
  switch (ev.type) {
    case "checkout.session.completed": {
      if (o.payment_status && o.payment_status !== "paid" && o.payment_status !== "no_payment_required") return;
      if (o.mode === "subscription") {
        let id = Number(o.client_reference_id || o.metadata?.user_id) || 0;
        if (!id && (o.customer_email || o.customer_details?.email)) id = ((await d.prepare("SELECT id FROM users WHERE email=?").get(o.customer_email || o.customer_details?.email)) as { id: number } | undefined)?.id ?? 0;
        if (id && (await d.prepare("SELECT 1 FROM users WHERE id=?").get(id))) await setPlan(id, "plus", "active", o.customer, o.subscription);
      } else if (o.metadata?.kind === "tip") {
        await d.prepare("INSERT INTO tips(creator_id,from_user,cents,currency,stripe_session,status) VALUES(?,?,?,?,?,'paid') ON CONFLICT(stripe_session) DO UPDATE SET status='paid'").run(Number(o.metadata.creator_id), Number(o.metadata.from_user) || null, o.amount_total ?? 0, o.currency ?? "eur", o.id);
      } else if (o.metadata?.kind === "bounty_pledge") {
        await d.prepare("UPDATE bounty_pledges SET status='held',payment_intent=?,stripe_session=? WHERE id=? AND status='pending'").run(o.payment_intent ?? null, o.id, Number(o.metadata.pledge_id));
      }
      return;
    }
    case "customer.subscription.updated": case "customer.subscription.deleted": {
      const uid = Number(o.metadata?.user_id) || (await byCustomer(o.customer));
      if (!uid) return;
      const live = ev.type !== "customer.subscription.deleted" && ["active", "trialing", "past_due"].includes(o.status);
      await setPlan(uid, live ? "plus" : "free", ev.type === "customer.subscription.deleted" ? "canceled" : String(o.status), o.customer, o.id);
      return;
    }
    case "invoice.paid": case "invoice.payment_failed": {
      const uid = await byCustomer(o.customer); if (!uid) return;
      if (ev.type === "invoice.paid") await setPlan(uid, "plus", "active", o.customer); else await d.prepare("UPDATE subscriptions SET status='past_due',updated_at=mp_now() WHERE user_id=?").run(uid);
      return;
    }
    case "account.updated": await markAccountUpdated(o); return;
  }
}
