import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { actor, body, fail, json } from "@/lib/api";
import { allow } from "@/lib/auth";
import { modBySlug } from "@/lib/queries";
/** POST {action: follow|favorite|rate, on?: boolean, stars?: 0-5} */
export async function POST(req: NextRequest, { params }: { params: { slug: string } }) {
  const u = await actor(req); if (!u) return fail("Log in to do that", 401);
  if (!allow("i:" + u.id, 90, 60_000)) return fail("Slow down a little", 429);
  const m = await modBySlug(params.slug); if (!m || m.status !== "approved") return fail("not found", 404);
  const b = await body(req), d = db();
  if (b.action === "follow" || b.action === "favorite") {
    const t = b.action === "follow" ? "follows" : "favorites";
    if (b.on === false) await d.prepare(`DELETE FROM ${t} WHERE user_id=? AND mod_id=?`).run(u.id, m.id);
    else await d.prepare(`INSERT OR IGNORE INTO ${t}(user_id,mod_id) VALUES(?,?)`).run(u.id, m.id);
    const count = (await d.prepare(`SELECT COUNT(*) c FROM ${t} WHERE mod_id=?`).get(m.id) as { c: number }).c;
    return json({ on: b.on !== false, count });
  }
  if (b.action === "rate") {
    const s = Number(b.stars);
    if (!Number.isInteger(s) || s < 0 || s > 5) return fail("Rating must be 1-5");
    if (s === 0) await d.prepare("DELETE FROM ratings WHERE user_id=? AND mod_id=?").run(u.id, m.id);
    else await d.prepare("INSERT INTO ratings(user_id,mod_id,stars) VALUES(?,?,?) ON CONFLICT(user_id,mod_id) DO UPDATE SET stars=excluded.stars").run(u.id, m.id, s);
    const r = await d.prepare("SELECT COALESCE(AVG(stars),0) a, COUNT(*) c FROM ratings WHERE mod_id=?").get(m.id) as { a: number; c: number };
    return json({ rating: r.a, count: r.c, mine: s });
  }
  return fail("Unknown action");
}
