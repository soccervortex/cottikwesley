import { NextRequest } from "next/server";
import crypto from "node:crypto";
import { json } from "@/lib/api";
export async function POST(req: NextRequest) {
  const raw = await req.text();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (secret) {
    const h = req.headers.get("stripe-signature") || "";
    const t = /t=(\d+)/.exec(h)?.[1], v1 = /v1=([0-9a-f]+)/.exec(h)?.[1];
    const exp = crypto.createHmac("sha256", secret).update(`${t}.${raw}`).digest("hex");
    if (!v1 || v1.length !== exp.length || !crypto.timingSafeEqual(Buffer.from(v1), Buffer.from(exp))) return json({ error: "bad signature" }, 401);
  }
  const ev = JSON.parse(raw || "{}");
  // TODO: persist to subscriptions / earnings tables (see supabase/schema.sql, lib/revenue.ts)
  return json({ received: ev.type ?? null });
}
