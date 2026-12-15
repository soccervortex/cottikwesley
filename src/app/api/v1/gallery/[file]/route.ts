import fs from "node:fs";
import path from "node:path";
import { db, FILES_DIR } from "@/lib/db";
export const dynamic = "force-dynamic";
export async function GET(_: Request, { params }: { params: { file: string } }) {
  if (!/^[a-f0-9]{32}\.webp$/.test(params.file)) return new Response("not found", { status: 404 });
  const r = await db().prepare("SELECT 1 FROM mod_images WHERE file=?").get(params.file);
  const p = path.join(FILES_DIR, "gallery", params.file);
  if (!r || !fs.existsSync(p)) return new Response("not found", { status: 404 });
  return new Response(new Uint8Array(fs.readFileSync(p)), { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff" } });
}
