import { NextRequest } from "next/server";
import { authed, json, unauthorized } from "@/lib/api";
import { db } from "@/lib/store";
/** POST {done:[jobId,...]} marks jobs complete and returns remaining pending jobs. */
export async function POST(req: NextRequest) {
  if (!authed(req)) return unauthorized();
  const { done = [] } = await req.json().catch(() => ({}));
  for (const j of db.mobile) if (done.includes(j.id)) j.state = "done";
  return json({ pending: db.mobile.filter((j) => j.state === "pending") });
}
