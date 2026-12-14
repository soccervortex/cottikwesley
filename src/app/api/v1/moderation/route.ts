import { NextRequest } from "next/server";
import { authed, json, unauthorized } from "@/lib/api";
import { db } from "@/lib/store";
export function GET(req: NextRequest) { if (!authed(req)) return unauthorized(); return json({ queue: db.queue }); }
/** PATCH {slug, approve:boolean} */
export async function PATCH(req: NextRequest) {
  if (!authed(req)) return unauthorized();
  const { slug, approve } = await req.json();
  const m = db.mods.find((x) => x.slug === slug);
  if (!m) return json({ error: "not found" }, 404);
  m.status = approve ? "approved" : "rejected";
  return json(m);
}
