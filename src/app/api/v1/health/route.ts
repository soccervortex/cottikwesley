import fs from "node:fs";
import path from "node:path";
import { DATA_DIR, db } from "@/lib/db";
export const dynamic = "force-dynamic";
/** Liveness check for the host: database reachable, catalog present, upload folder writable. No secrets. */
export async function GET() {
  let database = true, writable = true, mods = 0;
  try { mods = ((await db().prepare("SELECT COUNT(*) c FROM mods").get()) as { c: number }).c; } catch { database = false; }
  try { const f = path.join(DATA_DIR, ".write-test"); fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(f, "ok"); fs.rmSync(f); } catch { writable = false; }
  return Response.json({ ok: database, database: database ? (process.env.DATABASE_URL ? "postgres" : "embedded-local") : "down", catalogMods: mods, uploadsWritable: writable }, { status: database ? 200 : 503 });
}
