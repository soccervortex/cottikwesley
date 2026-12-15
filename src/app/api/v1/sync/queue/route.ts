import { NextRequest } from "next/server";
import { body, fail, json, str } from "@/lib/api";
import { allow, userFromReq } from "@/lib/auth";
import { deviceFromReq, enqueue, itemsOf, openFor } from "@/lib/sync";
export const dynamic = "force-dynamic";
/** GET with a device token: open items to install (marks them delivered). GET with a session: the user's recent items. */
export async function GET(req: NextRequest) {
  const dev = await deviceFromReq(req);
  if (dev) { if (!allow("syncq:" + dev.id, 120, 60_000)) return fail("Slow down", 429); return json({ items: await openFor(dev) }); }
  const u = await userFromReq(req); if (!u) return fail("Log in first", 401);
  return json({ items: await itemsOf(u.id) });
}
/** POST {slug, device_id?} (session): queue a mod, for example from the phone. A double tap adds nothing. */
export async function POST(req: NextRequest) {
  const u = await userFromReq(req); if (!u) return fail("Log in first", 401);
  if (!allow("syncadd:" + u.id, 60, 60_000)) return fail("Slow down a little", 429);
  const b = await body(req), did = b.device_id == null ? null : Number(b.device_id);
  if (did !== null && !Number.isInteger(did)) return fail("device_id must be a number");
  const r = await enqueue(u.id, str(b.slug, 80), did);
  return "error" in r ? fail(r.error, r.status) : json(r, r.created ? 201 : 200);
}
