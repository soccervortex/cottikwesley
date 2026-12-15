import { NextRequest } from "next/server";
import { authed, json, unauthorized } from "@/lib/api";
import { db } from "@/lib/db";
/** POST {done:[jobId,...]} marks jobs complete and returns remaining pending jobs. */
export async function POST(req: NextRequest) {
  if (!authed(req)) return unauthorized();
  const { done = [] } = await req.json().catch(() => ({}));
  const up = db().prepare("UPDATE legacy_jobs SET state='done' WHERE id=?");
  for (const id of Array.isArray(done) ? done : []) await up.run(String(id));
  return json({ pending: await db().prepare("SELECT * FROM legacy_jobs WHERE state='pending'").all() });
}
