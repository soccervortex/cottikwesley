import fs from "node:fs";
import path from "node:path";
import { db, FILES_DIR } from "@/lib/db";
export const dynamic = "force-dynamic";
const MIME: Record<string, string> = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" };
export async function GET(_: Request, { params }: { params: { slug: string } }) {
  const r = await db().prepare("SELECT icon_file FROM mods WHERE slug=? AND status='approved'").get(params.slug) as { icon_file: string | null } | undefined;
  if (!r?.icon_file) return new Response("not found", { status: 404 });
  const p = path.join(FILES_DIR, "icons", path.basename(r.icon_file));
  if (!fs.existsSync(p)) return new Response("not found", { status: 404 });
  return new Response(new Uint8Array(fs.readFileSync(p)), { headers: { "Content-Type": MIME[p.split(".").pop()!] || "application/octet-stream", "Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff" } });
}
