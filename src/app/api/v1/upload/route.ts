import { NextRequest } from "next/server";
import { mkdir, writeFile, readFile, rm, readdir, stat } from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { actor, fail, json } from "@/lib/api";
import { allow } from "@/lib/auth";
import { UPLOAD_DIR, db } from "@/lib/db";
import { scanBuffer } from "@/lib/moderation";
import { checkFile, cleanFileName, MAX_CHUNK, MAX_FILE } from "@/lib/filecheck";
import { createMod, addVersion, saveUploadRecord } from "@/lib/mods";
import { mailEnabled } from "@/lib/mail";
const safe = (s: string) => s.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
/**
 * Chunked upload (needs a session or the API bearer token).
 *  1. POST ?id&index&total with the raw chunk as body
 *  2. POST ?id&complete=1&filename=&sha256=  checks type, size and checksum, scans, stores. With draft=1 it only returns the upload id.
 *     Without draft (legacy) it also creates a pending mod (name, game, category, version params).
 */
export async function POST(req: NextRequest) {
  const u = await actor(req); if (!u) return fail("unauthorized", 401);
  if (mailEnabled() && !u.email_verified && u.role === "user") return fail("Confirm your email address first (see Settings).", 403);
  const p = req.nextUrl.searchParams;
  const id = safe(p.get("id") || "");
  if (id.length < 8) return fail("id required (min 8 characters)");
  const dir = path.join(UPLOAD_DIR, id), ownerFile = path.join(dir, "owner");
  const ownerOf = async () => { try { return await readFile(ownerFile, "utf8"); } catch { return null; } };
  const chunkNames = async () => (await readdir(dir)).filter((n) => /^\d+$/.test(n));
  if (p.get("complete")) {
    if ((await ownerOf()) !== String(u.id)) return fail("no chunks", 400);
    const names = (await chunkNames()).map(Number).sort((a, b) => a - b);
    if (!names.length || names.some((n, i) => n !== i)) return fail("missing chunks", 400);
    const parts: Buffer[] = [];
    for (const n of names) parts.push(await readFile(path.join(dir, String(n))));
    const buf = Buffer.concat(parts);
    await rm(dir, { recursive: true, force: true });
    const filename = cleanFileName(p.get("filename") || p.get("name") || "file.bin");
    const bad = checkFile(filename, buf); if (bad) return json({ error: bad, status: "rejected" }, 422);
    const want = (p.get("sha256") || "").toLowerCase();
    if (want && crypto.createHash("sha256").update(buf).digest("hex") !== want) return json({ error: "Checksum mismatch: the file was damaged during upload. Try again.", status: "rejected" }, 422);
    const scan = await scanBuffer(buf);
    if (!scan.clean) return json({ id, size: buf.length, scan, error: "Rejected by the malware scan: " + scan.result, status: "rejected" }, 422);
    const sha = await saveUploadRecord(id, u.id, filename, buf, scan.result);
    if (p.get("draft")) return json({ id, size: buf.length, sha256: sha, fileName: filename, scan, status: "uploaded" }, 201);
    const g = await db().prepare("SELECT slug,loaders,versions FROM games WHERE status='approved' AND slug=?").get((p.get("game") || "").toLowerCase()) as { slug: string; loaders: string; versions: string } | undefined
      ?? await db().prepare("SELECT slug,loaders,versions FROM games WHERE status='approved' ORDER BY slug LIMIT 1").get() as { slug: string; loaders: string; versions: string };
    const name = (p.get("name") || filename.replace(/\.[^.]+$/, "") || "Untitled").slice(0, 80);
    const m = await createMod(u.id, { name, summary: p.get("summary") || "", description: "", category: p.get("category") || "Utility", game: g.slug }, u.role === "admin" && u.username !== "api");
    if ("error" in m) return fail(m.error);
    const v = await addVersion(m.id, u.id, { version: p.get("version") || "1.0.0", gameVersions: [JSON.parse(g.versions)[0]], loaders: [JSON.parse(g.loaders)[0]], uploadId: id }, true);
    if ("error" in v) return fail(v.error);
    return json({ id, slug: m.slug, size: buf.length, scan, status: m.status === "approved" ? "published" : "pending_review" }, 201);
  }
  const index = Number(p.get("index")), total = Number(p.get("total"));
  if (!Number.isInteger(index) || !Number.isInteger(total) || index < 0 || index >= total || total > 5000) return fail("bad chunk", 400);
  const owner = await ownerOf();
  if (owner !== null && owner !== String(u.id)) return fail("forbidden", 403);
  if (owner === null) {
    if (index !== 0) return fail("start with chunk 0", 400);
    if (!allow("up:" + u.id, 30, 3600_000)) return fail("Too many uploads, try again later", 429);
    await mkdir(dir, { recursive: true }); await writeFile(ownerFile, String(u.id));
  }
  const chunk = Buffer.from(await req.arrayBuffer());
  if (chunk.length > MAX_CHUNK) return fail("chunk too large", 413);
  let used = chunk.length;
  for (const n of await chunkNames()) if (Number(n) !== index) used += (await stat(path.join(dir, n))).size;
  if (used > MAX_FILE) { await rm(dir, { recursive: true, force: true }); return fail("The file is over 200 MB.", 413); }
  await writeFile(path.join(dir, String(index)), chunk);
  return json({ received: index, count: (await chunkNames()).length, total });
}
