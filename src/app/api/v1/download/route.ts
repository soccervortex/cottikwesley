import { NextRequest } from "next/server";
import fs from "node:fs";
import { fail, json, actor } from "@/lib/api";
import { clientIp } from "@/lib/auth";
import { modBySlug, versionsOf } from "@/lib/queries";
import { recordDownload } from "@/lib/mods";
import { makeZip } from "@/lib/zip";
export const dynamic = "force-dynamic";
/** GET ?slug=&version= (version optional, defaults to latest release). */
export function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const m = modBySlug(p.get("slug") || "");
  const u = actor(req);
  if (!m || (m.status !== "approved" && !(u && (u.id === m.author_id || u.role !== "user")))) return fail("not found", 404);
  const vs = versionsOf(m.id);
  const want = p.get("version");
  const v = want ? vs.find((x) => x.version === want) : vs.find((x) => x.channel === "release") ?? vs[0];
  if (!v) return fail("This mod has no files yet", 404);
  if (m.premium && !(u && (u.plan === "plus" || u.id === m.author_id || u.role !== "user"))) return json({ error: "premium", message: "This mod is part of ModPlatform Plus." }, 402);
  if (m.status === "approved") recordDownload(m.id, v.id, clientIp(req));
  const headers = { "Content-Disposition": `attachment; filename="${v.file_name.replace(/"/g, "")}"`, "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store" };
  if (v.file_path && fs.existsSync(v.file_path)) {
    const buf = fs.readFileSync(v.file_path);
    return new Response(new Uint8Array(buf), { headers: { ...headers, "Content-Type": "application/octet-stream", "Content-Length": String(buf.length), ...(v.sha256 ? { "X-Checksum-Sha256": v.sha256 } : {}) } });
  }
  const zip = makeZip({ "README.txt": `${m.name} ${v.version} for ${m.game}\n\nThis is a sample file from the ModPlatform seed data. It contains no game code.\n` });
  return new Response(new Uint8Array(zip), { headers: { ...headers, "Content-Type": "application/zip", "Content-Length": String(zip.length) } });
}
