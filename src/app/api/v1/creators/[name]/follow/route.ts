import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { actor, body, fail, json } from "@/lib/api";
import { creatorByName } from "@/lib/queries";
export async function POST(req: NextRequest, { params }: { params: { name: string } }) {
  const u = await actor(req); if (!u) return fail("Log in to follow", 401);
  const c = await creatorByName(params.name); if (!c) return fail("not found", 404);
  if (c.id === u.id) return fail("You cannot follow yourself");
  const on = (await body(req)).on !== false;
  if (on) await db().prepare("INSERT OR IGNORE INTO creator_follows(user_id,creator_id) VALUES(?,?)").run(u.id, c.id);
  else await db().prepare("DELETE FROM creator_follows WHERE user_id=? AND creator_id=?").run(u.id, c.id);
  return json({ on, count: (await db().prepare("SELECT COUNT(*) c FROM creator_follows WHERE creator_id=?").get(c.id) as { c: number }).c });
}
