import { NextRequest } from "next/server";
import crypto from "node:crypto";
import { db } from "@/lib/db";
import { json } from "@/lib/api";
import { markAccountUpdated } from "@/lib/connect";
/** Verifies the Stripe signature (required) and toggles the Plus plan. Disabled (503) without STRIPE_WEBHOOK_SECRET. */
export async function POST(req: NextRequest) {
  const raw = await req.text();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return json({ error: "webhook not configured" }, 503);
  const h = req.headers.get("stripe-signature") || "";
  const t = /t=(\d+)/.exec(h)?.[1], v1 = /v1=([0-9a-f]+)/.exec(h)?.[1];
  const exp = crypto.createHmac("sha256", secret).update(`${t}.${raw}`).digest("hex");
  if (!t || !v1 || v1.length !== exp.length || !crypto.timingSafeEqual(Buffer.from(v1), Buffer.from(exp)) || Math.abs(Date.now() / 1000 - Number(t)) > 600) return json({ error: "bad signature" }, 401);
  const ev = JSON.parse(raw || "{}"), o = ev.data?.object ?? {};
  const email = o.customer_email || o.customer_details?.email;
  const d = db();
  if (ev.type === "checkout.session.completed" && email) {
    const u = d.prepare("SELECT id FROM users WHERE email=?").get(email) as { id: number } | undefined;
    if (u) { d.prepare("UPDATE users SET plan='plus' WHERE id=?").run(u.id); d.prepare("INSERT INTO subscriptions(user_id,status,stripe_customer,stripe_subscription) VALUES(?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET status=excluded.status,stripe_customer=excluded.stripe_customer,stripe_subscription=excluded.stripe_subscription,updated_at=datetime('now')").run(u.id, "active", o.customer ?? null, o.subscription ?? null); }
  } else if (ev.type === "account.updated") {
    markAccountUpdated(o);
  } else if (ev.type === "customer.subscription.deleted" && o.customer) {
    const s = d.prepare("SELECT user_id FROM subscriptions WHERE stripe_customer=?").get(o.customer) as { user_id: number } | undefined;
    if (s) { d.prepare("UPDATE users SET plan='free' WHERE id=?").run(s.user_id); d.prepare("UPDATE subscriptions SET status='canceled' WHERE user_id=?").run(s.user_id); }
  }
  return json({ received: ev.type ?? null });
}
