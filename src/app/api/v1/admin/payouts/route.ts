import { NextRequest } from "next/server";
import { actor, body, fail, json } from "@/lib/api";
import { computePeriod, connectEnabled, runPayouts } from "@/lib/connect";
/** Admin only. {period:"2026-11", poolCents:12345} computes payouts for that month, {run:true} sends pending ones through Stripe. */
export async function POST(req: NextRequest) {
  const u = await actor(req); if (!u || u.role !== "admin") return fail("forbidden", 403);
  if (!connectEnabled()) return fail("Stripe is not configured (STRIPE_SECRET_KEY)", 503);
  const b = await body(req);
  try {
    const computed = b.period ? await computePeriod(String(b.period), Number(b.poolCents)) : undefined;
    const sent = b.run ? await runPayouts() : undefined;
    return json({ computed, sent });
  } catch (e) { return fail(e instanceof Error ? e.message : "error"); }
}
