import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { db, MIRROR_DIR } from "./db";
import type { VersionRow } from "./types";

/** Most mods in the catalog are hosted by their author, not by us: there is no file to install
 *  from directly. To let the companion install them anyway, we fetch the file here once, verify
 *  a checksum against it, and let the companion download that temporary copy. The copy is removed
 *  again shortly after (TTL below), so we never become a permanent mirror of someone else's file. */
const TTL_MS = 20 * 60 * 1000;
const MAX_BYTES = 400 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 90_000;

export type Mirrored = { path: string; sha256: string; size: number };

const safeName = (id: number, fileName: string) => `${id}-${fileName.replace(/[^a-zA-Z0-9.-]/g, "_").slice(-120)}`;

function removeIfExists(p: string | null) {
  if (p) try { fs.unlinkSync(p); } catch { /* already gone */ }
}

/** Deletes expired mirrored copies. Cheap, so it is run opportunistically rather than on a timer. */
export async function sweepExpiredMirrors() {
  const now = Date.now();
  const rows = (await db().prepare("SELECT id,mirror_path FROM versions WHERE mirror_path IS NOT NULL AND mirror_expires_at<?").all(now)) as { id: number; mirror_path: string }[];
  for (const r of rows) {
    removeIfExists(r.mirror_path);
    await db().prepare("UPDATE versions SET mirror_path=NULL,mirror_sha256='',mirror_size=0,mirror_expires_at=0 WHERE id=?").run(r.id);
  }
}

/** Fetches and caches v.external_url if needed, verifies it is still on disk, and returns its
 *  local path and checksum. Returns null if there is nothing to mirror or the fetch failed. */
export async function ensureMirrored(v: VersionRow): Promise<Mirrored | null> {
  if (v.file_path) return null; // already hosted directly, nothing to mirror
  if (!v.external_url) return null;
  if (v.mirror_path && v.mirror_expires_at > Date.now() && fs.existsSync(v.mirror_path)) {
    return { path: v.mirror_path, sha256: v.mirror_sha256, size: v.mirror_size };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(v.external_url, { signal: controller.signal, headers: { "User-Agent": "modplatform-mirror/1.0" } });
    if (!res.ok || !res.body) return null;
    const declared = Number(res.headers.get("content-length") || "0");
    if (declared > MAX_BYTES) return null;

    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length === 0 || buf.length > MAX_BYTES) return null;

    const sha256 = crypto.createHash("sha256").update(buf).digest("hex");
    const dest = path.join(MIRROR_DIR, safeName(v.id, v.file_name || "mod.bin"));
    fs.mkdirSync(MIRROR_DIR, { recursive: true });
    fs.writeFileSync(dest, buf);
    const expiresAt = Date.now() + TTL_MS;

    removeIfExists(v.mirror_path); // drop a stale copy under a different name, if any
    await db().prepare("UPDATE versions SET mirror_path=?,mirror_sha256=?,mirror_size=?,mirror_expires_at=? WHERE id=?")
      .run(dest, sha256, buf.length, expiresAt, v.id);
    return { path: dest, sha256, size: buf.length };
  } catch {
    return null; // origin blocked us, timed out, or needs an interactive page: fall back to the redirect
  } finally {
    clearTimeout(timeout);
  }
}

/** Called once a mirrored file has actually been served, so it does not wait out its whole TTL. */
export async function releaseMirror(v: VersionRow) {
  if (!v.mirror_path) return;
  removeIfExists(v.mirror_path);
  await db().prepare("UPDATE versions SET mirror_path=NULL,mirror_sha256='',mirror_size=0,mirror_expires_at=0 WHERE id=? AND mirror_path=?").run(v.id, v.mirror_path);
}
