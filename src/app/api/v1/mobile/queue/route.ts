import { NextRequest } from "next/server";
import { authed, json, unauthorized } from "@/lib/api";
import { db } from "@/lib/db";
export async function GET(req: NextRequest) {
  if (!authed(req)) return unauthorized();
  const d = req.nextUrl.searchParams.get("device");
  const jobs = (d ? await db().prepare("SELECT * FROM legacy_jobs WHERE state='pending' AND device=?").all(d) : await db().prepare("SELECT * FROM legacy_jobs WHERE state='pending'").all());
  return json({ jobs });
}
/** POST {slug, device, action?} queues an install from mobile for a desktop to pick up. */
export async function POST(req: NextRequest) {
  if (!authed(req)) return unauthorized();
  const b = await req.json().catch(() => ({}));
  if (!await db().prepare("SELECT 1 FROM mods WHERE slug=?").get(String(b.slug))) return json({ error: "unknown mod" }, 404);
  const job = { id: crypto.randomUUID(), slug: String(b.slug), device: String(b.device || "desktop"), action: b.action === "remove" ? "remove" : "install", state: "pending" };
  await db().prepare("INSERT INTO legacy_jobs(id,slug,device,action,state) VALUES(?,?,?,?,?)").run(job.id, job.slug, job.device, job.action, job.state);
  return json(job, 201);
}
