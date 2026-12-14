import { NextRequest } from "next/server";
import { json } from "@/lib/api";
import { db } from "@/lib/store";
export function GET(req: NextRequest) {
  const m = db.mods.find((x) => x.slug === req.nextUrl.searchParams.get("slug"));
  if (!m) return json({ error: "not found" }, 404);
  m.downloads++;
  const body = `Placeholder package for ${m.name} v${m.version}\n`;
  return new Response(body, { headers: { "Content-Type": "application/octet-stream", "Content-Disposition": `attachment; filename="${m.slug}-${m.version}.txt"` } });
}
