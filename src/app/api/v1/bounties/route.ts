import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { actor, body, fail, json, str } from "@/lib/api";
import { allow } from "@/lib/auth";
import { listBounties } from "@/lib/bounties";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) { return json({ bounties: await listBounties(req.nextUrl.searchParams.get("game") || undefined) }); }
/** POST {game, title, description}: request a mod or an update. Funding happens with pledges. */
export async function POST(req: NextRequest) {
  const u = await actor(req); if (!u) return fail("Log in first", 401);
  if (!allow("bounty:" + u.id, 5, 86_400_000)) return fail("Too many bounties today", 429);
  const b = await body(req), title = str(b.title, 100), description = str(b.description, 3000), game = str(b.game, 60);
  if (title.length < 5) return fail("Give the bounty a title of at least 5 characters");
  if (!(await db().prepare("SELECT 1 FROM games WHERE status='approved' AND slug=?").get(game))) return fail("Unknown game");
  const r = await db().prepare("INSERT INTO bounties(requester_id,game_slug,title,description) VALUES(?,?,?,?)").run(u.id, game, title, description);
  return json({ id: Number(r.lastInsertRowid) }, 201);
}
