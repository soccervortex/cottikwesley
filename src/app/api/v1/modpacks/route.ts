import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { body, fail, json, str } from "@/lib/api";
import { userFromReq } from "@/lib/auth";
import { isPlus } from "@/lib/plus";
/** Plus perk: cloud synced modpacks. GET list, POST {name, game, items:[{slug,version}]} upsert, DELETE ?name= */
async function plus(req: NextRequest) { const u = await userFromReq(req); return !u ? { err: fail("Log in first", 401) } : !isPlus(u) ? { err: json({ error: "plus", message: "Cloud modpacks are part of ModPlatform Plus." }, 402) } : { u }; }
export async function GET(req: NextRequest) {
  const a = await plus(req); if (a.err) return a.err;
  const rows = (await db().prepare("SELECT name,game_slug,items,updated_at FROM modpacks WHERE user_id=? ORDER BY name").all(a.u!.id)) as { name: string; game_slug: string; items: string; updated_at: string }[];
  return json({ modpacks: rows.map((r) => ({ name: r.name, game: r.game_slug, items: JSON.parse(r.items), updatedAt: r.updated_at })) });
}
export async function POST(req: NextRequest) {
  const a = await plus(req); if (a.err) return a.err;
  const b = await body(req), name = str(b.name, 60), game = str(b.game, 60);
  const items = (Array.isArray(b.items) ? b.items : []).slice(0, 200).map((i: any) => ({ slug: str(i?.slug, 80), version: str(i?.version, 32) })).filter((i) => i.slug);
  if (name.length < 2) return fail("Name the modpack");
  if (!(await db().prepare("SELECT 1 FROM games WHERE status='approved' AND slug=?").get(game))) return fail("Unknown game");
  if (((await db().prepare("SELECT COUNT(*) c FROM modpacks WHERE user_id=?").get(a.u!.id)) as { c: number }).c >= 20 && !(await db().prepare("SELECT 1 FROM modpacks WHERE user_id=? AND name=?").get(a.u!.id, name))) return fail("At most 20 modpacks");
  await db().prepare("INSERT INTO modpacks(user_id,name,game_slug,items) VALUES(?,?,?,?) ON CONFLICT(user_id,name) DO UPDATE SET game_slug=excluded.game_slug,items=excluded.items,updated_at=mp_now()").run(a.u!.id, name, game, JSON.stringify(items));
  return json({ ok: true });
}
export async function DELETE(req: NextRequest) {
  const a = await plus(req); if (a.err) return a.err;
  await db().prepare("DELETE FROM modpacks WHERE user_id=? AND name=?").run(a.u!.id, req.nextUrl.searchParams.get("name") || "");
  return json({ ok: true });
}
