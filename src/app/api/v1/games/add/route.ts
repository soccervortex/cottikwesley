import { NextRequest } from "next/server";
import { actor, body, fail, json, str } from "@/lib/api";
import { allow, isStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { lookupGame, searchCatalog } from "@/lib/game-catalog";
import { addGame } from "@/lib/game-add";
import { refreshGameArt } from "@/lib/game-art";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const u = await actor(req); if (!u) return fail("Log in first", 401);
  if (!allow("gs:" + u.id, 60, 3600_000)) return fail("Too many searches, try again later", 429);
  const q = (req.nextUrl.searchParams.get("q") || "").trim().slice(0, 80);
  if (q.length < 2) return fail("Type at least 2 characters");
  try { return json({ results: await searchCatalog(q) }); } catch (e) { return fail(e instanceof Error ? e.message : "Search failed", 502); }
}
/** { source, id } adds a picked game. Staff additions go live, others wait for approval. */
export async function POST(req: NextRequest) {
  const u = await actor(req); if (!u) return fail("Log in first", 401);
  if (!isStaff(u) && !allow("ga:" + u.id, 5, 3600_000)) return fail("You can suggest 5 games per hour", 429);
  const b = await body(req);
  try {
    const g = await lookupGame(str(b.source, 10), str(b.id, 20));
    if (!g) return fail("That is not a game we can add");
    const r = await addGame(g, isStaff(u));
    if (!r.existed) await refreshGameArt(db(), [{ slug: r.slug, ...(g.source === "steam" ? { steam: Number(g.id) } : { wikidata: g.id }) }]);
    return json(r, r.existed ? 200 : 201);
  } catch (e) { return fail(e instanceof Error ? e.message : "Could not add the game", 502); }
}
/** Staff only: { slug, approve } publishes or removes a suggested game. */
export async function PATCH(req: NextRequest) {
  const u = await actor(req); if (!u || !isStaff(u)) return fail("forbidden", 403);
  const b = await body(req);
  await db().prepare(b.approve ? "UPDATE games SET status='approved' WHERE slug=?" : "DELETE FROM games WHERE slug=? AND status='pending'").run(str(b.slug, 80));
  return json({ ok: true });
}
