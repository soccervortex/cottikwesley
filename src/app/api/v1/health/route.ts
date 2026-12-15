import fs from "node:fs";
import path from "node:path";
import { DATA_DIR, db } from "@/lib/db";
export const dynamic = "force-dynamic";
/** Liveness and storage check for the host. Shows whether DATA_DIR is explicitly configured and writable. No secrets. */
export function GET() {
  let writable = true;
  try { db().prepare("SELECT 1").get(); const f = path.join(DATA_DIR, ".write-test"); fs.writeFileSync(f, "ok"); fs.rmSync(f); } catch { writable = false; }
  return Response.json({ ok: writable, dataDirConfigured: !!process.env.DATA_DIR, writable }, { status: writable ? 200 : 503 });
}
