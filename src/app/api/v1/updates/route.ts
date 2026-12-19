import { NextRequest } from "next/server";
import { fail, json } from "@/lib/api";
import { userFromReq } from "@/lib/auth";
import { deviceFromReq } from "@/lib/sync";
import { db } from "@/lib/db";
import { isPlus, updatesFor } from "@/lib/plus";
export const dynamic = "force-dynamic";
/** Plus perk. GET ?installed=slug:ver,slug:ver&loader=&gv= returns newer clean releases. Accepts a session or a companion device token. */
export async function GET(req: NextRequest) {
  const dev = await deviceFromReq(req);
  const u = (await userFromReq(req)) ?? (dev ? ((await db().prepare("SELECT id,plan FROM users WHERE id=?").get(dev.user_id)) as { id: number; plan: string }) : null);
  if (!u) return fail("Log in first", 401);
  if (!isPlus(u)) return json({ error: "plus", message: "Automatic updates are part of ModPlatform Plus." }, 402);
  const p = req.nextUrl.searchParams, installed = (p.get("installed") || "").split(",").map((x) => x.split(":")).filter((x) => x[0] && x[1]).map(([slug, version]) => ({ slug, version }));
  return json({ updates: await updatesFor(installed, p.get("loader") || undefined, p.get("gv") || undefined) });
}
