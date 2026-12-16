import { NextRequest } from "next/server";
import fs from "node:fs";
import { fail, json, actor } from "@/lib/api";
import { clientIp, type User } from "@/lib/auth";
import { db } from "@/lib/db";
import { modBySlug, versionsOf } from "@/lib/queries";
import { recordDownload } from "@/lib/mods";
import { deviceFromReq } from "@/lib/sync";
import { ensureMirrored, releaseMirror } from "@/lib/mirror";
export const dynamic = "force-dynamic";
/** GET ?slug=&version= (version optional, defaults to latest release). */
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const m = await modBySlug(p.get("slug") || "");
  const dev = await deviceFromReq(req);
  const u = (await actor(req)) ?? (dev ? await userOf(dev.user_id) : null);
  if (!m || (m.status !== "approved" && !(u && (u.id === m.author_id || u.role !== "user")))) return fail("not found", 404);
  const vs = await versionsOf(m.id);
  const want = p.get("version");
  const v = want ? vs.find((x) => x.version === want) : vs.find((x) => x.channel === "release") ?? vs[0];
  if (!v) return fail("This mod has no files yet", 404);
  if (m.premium && !(u && (u.plan === "plus" || u.id === m.author_id || u.role !== "user"))) return json({ error: "premium", message: "This mod is part of ModPlatform Plus." }, 402);
  if (m.status === "approved") await recordDownload(m.id, v.id, clientIp(req));
  const headers = { "Content-Disposition": `attachment; filename="${v.file_name.replace(/"/g, "")}"`, "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store" };
  if (v.file_path && fs.existsSync(v.file_path)) {
    const buf = fs.readFileSync(v.file_path);
    return new Response(new Uint8Array(buf), { headers: { ...headers, "Content-Type": "application/octet-stream", "Content-Length": String(buf.length), ...(v.sha256 ? { "X-Checksum-Sha256": v.sha256 } : {}) } });
  }
  if (dev) {
    // The companion needs the bytes locally with a verified checksum: fetch the author's file
    // once, serve this temporary copy, then drop it again rather than hosting it ourselves.
    const mirrored = await ensureMirrored(v);
    if (mirrored) {
      const buf = fs.readFileSync(mirrored.path);
      const res = new Response(new Uint8Array(buf), { headers: { ...headers, "Content-Type": "application/octet-stream", "Content-Length": String(buf.length), "X-Checksum-Sha256": mirrored.sha256 } });
      await releaseMirror(v);
      return res;
    }
  }
  if (v.external_url) return new Response(null, { status: 302, headers: { Location: v.external_url, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  return fail("This version has no file", 404);
}
/** A desktop device token may download for its owner (Plus rules apply to the owner). */
async function userOf(userId: number) {
  return (await db().prepare("SELECT id,username,email,role,plan,bio,banned,hue,created_at,email_verified FROM users WHERE id=?").get(userId)) as User | null;
}
