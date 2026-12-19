import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { actor, body, fail, json, str } from "@/lib/api";
import { allow, isStaff } from "@/lib/auth";
import { normalizeGithubProfile } from "@/lib/github";
/** POST: a logged in modder applies (voluntary, original work attested). GET: own application. PATCH (staff): {user, status: accepted|declined}. */
export async function GET(req: NextRequest) {
  const u = await actor(req); if (!u) return fail("Log in first", 401);
  return json({ application: (await db().prepare("SELECT status,pitch,links,games,created_at FROM early_creators WHERE user_id=?").get(u.id)) ?? null });
}
export async function POST(req: NextRequest) {
  const u = await actor(req); if (!u) return fail("Log in first", 401);
  if (!allow("early:" + u.id, 5, 3600_000)) return fail("Too many attempts, try again later", 429);
  const b = await body(req), pitch = str(b.pitch, 1000), links = str(b.links, 500);
  if (b.original !== true) return fail("Confirm that you apply with your own original work");
  if (pitch.length < 20) return fail("Tell us a bit about what you make (at least 20 characters)");
  const games = (Array.isArray(b.games) ? b.games : []).map((g) => str(g, 40)).filter(Boolean).slice(0, 6);
  const gh = str(b.github, 200), github = gh ? normalizeGithubProfile(gh) : "";
  if (gh && !github) return fail("That does not look like a GitHub profile");
  await db().tx(async () => {
    await db().prepare("INSERT INTO early_creators(user_id,pitch,links,games,original_work) VALUES(?,?,?,?,1) ON CONFLICT(user_id) DO UPDATE SET pitch=excluded.pitch,links=excluded.links,games=excluded.games").run(u.id, pitch, links, JSON.stringify(games));
    if (github) await db().prepare("UPDATE users SET external_url=? WHERE id=?").run(github, u.id);
  });
  return json({ ok: true, status: "applied" }, 201);
}
export async function PATCH(req: NextRequest) {
  const u = await actor(req); if (!u || !isStaff(u)) return fail("forbidden", 403);
  const b = await body(req), status = b.status === "accepted" ? "accepted" : b.status === "declined" ? "declined" : "";
  const t = (await db().prepare("SELECT id FROM users WHERE username=?").get(str(b.user, 40))) as { id: number } | undefined;
  if (!status || !t) return fail("user and status (accepted|declined) required");
  await db().tx(async () => {
    await db().prepare("UPDATE early_creators SET status=? WHERE user_id=?").run(status, t.id);
    await db().prepare("UPDATE users SET early_creator=? WHERE id=?").run(status === "accepted" ? 1 : 0, t.id);
  });
  return json({ ok: true });
}
