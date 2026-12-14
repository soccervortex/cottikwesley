import { NextRequest } from "next/server";
import { mkdir, writeFile, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { authed, json, unauthorized } from "@/lib/api";
import { db } from "@/lib/store";
import { scanBuffer } from "@/lib/moderation";
const DIR = path.join(process.cwd(), ".data", "uploads");
const safe = (s: string) => s.replace(/[^a-zA-Z0-9_-]/g, "");
/** Chunked upload: POST ?id&index&total with raw body; then POST ?id&complete=1&name&filename. */
export async function POST(req: NextRequest) {
  if (!authed(req)) return unauthorized();
  const p = req.nextUrl.searchParams;
  const id = safe(p.get("id") || "");
  if (!id) return json({ error: "id required" }, 400);
  const dir = path.join(DIR, id);
  if (p.get("complete")) {
    const total = db.chunks.get(id)?.size ?? 0;
    if (!total) return json({ error: "no chunks" }, 400);
    const parts: Buffer[] = [];
    for (let i = 0; i < total; i++) parts.push(await readFile(path.join(dir, String(i))));
    const buf = Buffer.concat(parts);
    const scan = await scanBuffer(buf);
    const name = (p.get("name") || "Untitled").slice(0, 80);
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || id;
    await writeFile(path.join(dir, "final.bin"), buf);
    db.queue.push({ id, slug, version: "1.0.0", state: scan.clean ? "clean" as const : "infected" as const, scanResult: scan.result });
    if (scan.clean) db.mods.push({ id, slug, name, summary: "Pending review", description: "", category: "Utility", game: "Unknown", author: "you", downloads: 0, version: "1.0.0", sizeBytes: buf.length, status: "pending" });
    else await rm(dir, { recursive: true, force: true });
    db.chunks.delete(id);
    return json({ id, slug, size: buf.length, scan, status: scan.clean ? "pending_review" : "rejected" }, scan.clean ? 201 : 422);
  }
  const index = Number(p.get("index")), total = Number(p.get("total"));
  if (!Number.isInteger(index) || index < 0 || index >= total || total > 5000) return json({ error: "bad chunk" }, 400);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, String(index)), Buffer.from(await req.arrayBuffer()));
  const m = db.chunks.get(id) ?? new Map<number, number>(); m.set(index, 1); db.chunks.set(id, m);
  return json({ received: index, count: m.size, total });
}
