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
  const parts = h.split(",").map((x) => x.trim().split("="));
  const t = parts.find((x) => x[0] === "t")?.[1];
  const sigs = parts.filter((x) => x[0] === "v1" && x[1]).map((x) => x[1]);
  if (!t || !sigs.length || !Number.isFinite(Number(t)) || Math.abs(Date.now() / 1000 - Number(t)) > 600) return json({ error: "bad signature" }, 401);
  const exp = Buffer.from(crypto.createHmac("sha256", secret).update(`${t}.${raw}`).digest("hex"));
  const ok = sigs.reduce((m, v) => { const b = Buffer.from(v); return (b.length === exp.length && crypto.timingSafeEqual(b, exp)) || m; }, false);
  if (!ok) return json({ error: "bad signature" }, 401);
  let ev: any;
  try { ev = JSON.parse(raw || "{}"); } catch { return json({ error: "invalid json" }, 400); }
  if (!ev || typeof ev !== "object") return json({ error: "invalid event" }, 400);
  const o = ev.data?.object ?? {};
  const email = o.customer_email || o.customer_details?.email;
  const d = db();
  if (ev.type === "checkout.session.completed" && email) {
    const u = await d.prepare("SELECT id FROM users WHERE email=?").get(email) as { id: number } | undefined;
    if (u) { await d.prepare("UPDATE users SET plan='plus' WHERE id=?").run(u.id); await d.prepare("INSERT INTO subscriptions(user_id,status,stripe_customer,stripe_subscription) VALUES(?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET status=excluded.status,stripe_customer=excluded.stripe_customer,stripe_subscription=excluded.stripe_subscription,updated_at=datetime('now')").run(u.id, "active", o.customer ?? null, o.subscription ?? null); }
  } else if (ev.type === "account.updated") {
    await markAccountUpdated(o);
  } else if (ev.type === "customer.subscription.deleted" && o.customer) {
    const s = await d.prepare("SELECT user_id FROM subscriptions WHERE stripe_customer=?").get(o.customer) as { user_id: number } | undefined;
    if (s) { await d.prepare("UPDATE users SET plan='free' WHERE id=?").run(s.user_id); await d.prepare("UPDATE subscriptions SET status='canceled' WHERE user_id=?").run(s.user_id); }
  }
  return json({ received: ev.type ?? null });
}
