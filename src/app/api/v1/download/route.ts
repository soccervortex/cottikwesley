import { NextRequest } from "next/server";
import fs from "node:fs";
import { Readable } from "node:stream";
import { resolveInstall } from "@/lib/deps";
import { zipStore } from "@/lib/zipw";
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
  const cdn = p.get("cdn") === "1" && !m.premium, plusCdn = (process.env.PLUS_CDN_URL || "").replace(/\/+$/, "");
  if (p.get("bundle") === "1") return bundle(req, m.slug, v.version, p, u);
  if (m.status === "approved" && !cdn) await recordDownload(m.id, v.id, clientIp(req));
  // Plus perk: free public files are served from the CDN edge when PLUS_CDN_URL is configured
  if (u?.plan === "plus" && plusCdn && !m.premium && !cdn && v.file_path) return new Response(null, { status: 302, headers: { Location: `${plusCdn}/api/v1/download?slug=${encodeURIComponent(m.slug)}&version=${encodeURIComponent(v.version)}&cdn=1`, "Cache-Control": "no-store" } });
  const headers: Record<string, string> = { "Content-Disposition": `attachment; filename="${v.file_name.replace(/"/g, "")}"`, "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store" };
  if (cdn) headers["Cache-Control"] = "public, max-age=86400";
  if (v.file_path && fs.existsSync(v.file_path)) {
    const size = fs.statSync(v.file_path).size, deps = (await resolveInstall(m.slug, { version: v.version })).items.map((i) => i.slug + "@" + i.version).join(",");
    return new Response(Readable.toWeb(fs.createReadStream(v.file_path)) as unknown as ReadableStream, { headers: { ...headers, "Content-Type": "application/octet-stream", "Content-Length": String(size), ...(v.sha256 ? { "X-Checksum-Sha256": v.sha256 } : {}), ...(deps ? { "X-Required-Dependencies": deps } : {}) } });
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

/** ?bundle=1: one ZIP with the mod and all required dependencies (loader and game version aware), plus modplatform-install.json. Refuses on conflicts. */
async function bundle(req: NextRequest, slug: string, version: string, p: URLSearchParams, u: User | null) {
  const installed = (p.get("installed") || "").split(",").map((x) => x.split(":")).filter((x) => x[0] && x[1]).map(([slug, version]) => ({ slug, version }));
  const r = await resolveInstall(slug, { version, loader: p.get("loader") || undefined, gameVersion: p.get("gv") || undefined, installed });
  if (!r.root) return fail("not found", 404);
  if (r.plan.conflicts.length) return json({ error: "conflict", conflicts: r.plan.conflicts }, 409);
  const files: { name: string; data: Buffer }[] = [], missing: string[] = [], all = [r.root, ...r.items];
  for (const it of all) {
    const row = (await db().prepare("SELECT m.premium,m.author_id FROM mods m WHERE m.slug=?").get(it.slug)) as { premium: number; author_id: number };
    if (row.premium && !(u && (u.plan === "plus" || u.id === row.author_id || u.role !== "user"))) return json({ error: "premium", message: `${it.name} is part of ModPlatform Plus.` }, 402);
    if (it.filePath && fs.existsSync(it.filePath)) files.push({ name: `${it.slug}/${it.fileName}`, data: fs.readFileSync(it.filePath) }); else missing.push(it.slug);
  }
  files.push({ name: "modplatform-install.json", data: Buffer.from(JSON.stringify({ mod: slug, version: r.root.version, items: all.map(({ filePath, ...x }) => x), optional: r.plan.optional, notHosted: missing }, null, 2)) });
  for (const it of all) if (!missing.includes(it.slug)) await recordDownload((await db().prepare("SELECT id FROM mods WHERE slug=?").get(it.slug) as { id: number }).id, (await db().prepare("SELECT v.id FROM versions v JOIN mods m ON m.id=v.mod_id WHERE m.slug=? AND v.version=?").get(it.slug, it.version) as { id: number }).id, clientIp(req));
  return new Response(new Uint8Array(zipStore(files)), { headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${slug}-bundle.zip"`, "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store" } });
}
