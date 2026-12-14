import { NextRequest } from "next/server";
import { json } from "@/lib/api";
import { createCheckout } from "@/lib/stripe";
export async function POST(req: NextRequest) {
  const { email } = await req.json().catch(() => ({}));
  if (!email) return json({ error: "email required" }, 400);
  const r = await createCheckout(email, req.nextUrl.origin);
  return r.configured ? json(r) : json({ error: "stripe not configured" }, 501);
}
