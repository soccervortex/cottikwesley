import { NextRequest } from "next/server";
import { authed, json, unauthorized } from "@/lib/api";
import { db } from "@/lib/store";
export function GET(req: NextRequest) {
  if (!authed(req)) return unauthorized();
  const d = req.nextUrl.searchParams.get("device");
  return json({ jobs: db.mobile.filter((j) => j.state === "pending" && (!d || j.device === d)) });
}
/** POST {slug, device, action?} queues an install from mobile for a desktop to pick up. */
export async function POST(req: NextRequest) {
  if (!authed(req)) return unauthorized();
  const b = await req.json();
  if (!db.mods.some((m) => m.slug === b.slug)) return json({ error: "unknown mod" }, 404);
  const job = { id: crypto.randomUUID(), slug: b.slug, device: b.device || "desktop", action: b.action === "remove" ? "remove" as const : "install" as const, state: "pending" as const };
  db.mobile.push(job);
  return json(job, 201);
}
