import { NextRequest } from "next/server";
import { mkdir, writeFile, readFile, rm, readdir } from "node:fs/promises";
import path from "node:path";
import { actor, fail, json } from "@/lib/api";
import { UPLOAD_DIR, db } from "@/lib/db";
import { scanBuffer } from "@/lib/moderation";
import { createMod, addVersion, saveUploadRecord } from "@/lib/mods";
const safe = (s: string) => s.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
const MAX = 200 * 1024 * 1024;
/**
 * Chunked upload (needs a session or the API bearer token).
 *  1. POST ?id&index&total with the raw chunk as body
 *  2. POST ?id&complete=1&filename=  scans the file. With draft=1 it only returns the upload id.
 *     Without draft (legacy) it also creates a pending mod (name, game, category, version params).
 */
export async function POST(req: NextRequest) {
  const u = actor(req); if (!u) return fail("unauthorized", 401);
  const p = req.nextUrl.searchParams;
  const id = safe(p.get("id") || "");
  if (id.length < 8) return fail("id required (min 8 characters)");
  const dir = path.join(UPLOAD_DIR, id);
  const ownerFile = path.join(dir, "owner");
  const owned = async () => { try { return (await readFile(ownerFile, "utf8")) === String(u.id); } catch { return false; } };
  if (p.get("complete")) {
    if (!(await owned())) return fail("no chunks", 400);
    const names = (await readdir(dir)).filter((n) => /^\d+$/.test(n)).map(Number).sort((a, b) => a - b);
    if (!names.length || names.some((n, i) => n !== i)) return fail("missing chunks", 400);
    const parts: Buffer[] = [];
    for (const n of names) parts.push(await readFile(path.join(dir, String(n))));
    const buf = Buffer.concat(parts);
    await Promise.all(names.map((n) => rm(path.join(dir, String(n)))));
    const scan = await scanBuffer(buf);
    const filename = p.get("filename") || p.get("name") || "file.bin";
    if (!scan.clean) { await rm(dir, { recursive: true, force: true }); return json({ id, size: buf.length, scan, status: "rejected" }, 422); }
    const sha = saveUploadRecord(id, u.id, filename, buf, scan.result);
    if (p.get("draft")) return json({ id, size: buf.length, sha256: sha, fileName: filename, scan, status: "uploaded" }, 201);
    const g = db().prepare("SELECT slug,loaders,versions FROM games WHERE slug=?").get((p.get("game") || "").toLowerCase()) as { slug: string; loaders: string; versions: string } | undefined
      ?? db().prepare("SELECT slug,loaders,versions FROM games ORDER BY slug LIMIT 1").get() as { slug: string; loaders: string; versions: string };
    const name = (p.get("name") || filename.replace(/\.[^.]+$/, "") || "Untitled").slice(0, 80);
    const m = createMod(u.id, { name, summary: p.get("summary") || "", description: "", category: p.get("category") || "Utility", game: g.slug }, u.role === "admin" && u.username !== "api");
    if ("error" in m) return fail(m.error);
    const v = addVersion(m.id, u.id, { version: p.get("version") || "1.0.0", gameVersions: [JSON.parse(g.versions)[0]], loaders: [JSON.parse(g.loaders)[0]], uploadId: id }, true);
    if ("error" in v) return fail(v.error);
    return json({ id, slug: m.slug, size: buf.length, scan, status: m.status === "approved" ? "published" : "pending_review" }, 201);
  }
  const index = Number(p.get("index")), total = Number(p.get("total"));
  if (!Number.isInteger(index) || !Number.isInteger(total) || index < 0 || index >= total || total > 5000) return fail("bad chunk", 400);
  await mkdir(dir, { recursive: true });
  if (index === 0 && !(await owned())) await writeFile(ownerFile, String(u.id));
  else if (!(await owned())) return fail("forbidden", 403);
  const chunk = Buffer.from(await req.arrayBuffer());
  if (chunk.length > 8 * 1024 * 1024 || index * 1024 * 1024 > MAX) return fail("chunk too large", 413);
  await writeFile(path.join(dir, String(index)), chunk);
  const count = (await readdir(dir)).filter((n) => /^\d+$/.test(n)).length;
  return json({ received: index, count, total });
}
