import { NextRequest } from "next/server";
import { fail, json } from "@/lib/api";
import { userFromReq } from "@/lib/auth";
import { creatorAnalytics, PAYOUT_SCHEDULE } from "@/lib/plus";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const u = await userFromReq(req); if (!u) return fail("Log in first", 401);
  return json({ ...(await creatorAnalytics(u.id)), schedule: PAYOUT_SCHEDULE });
}
