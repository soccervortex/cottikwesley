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

/** Steam Workshop has no HTTP file to fetch: the item only comes down through Steam itself
 *  (steamcmd or the game client). Recognising the URL here skips a request that could only
 *  ever return the workshop's HTML page, never the content. */
const isSteamWorkshopPage = (url: string) => { try { return new URL(url).hostname === "steamcommunity.com"; } catch { return false; } };

/** The Factorio mod portal's own page for a mod is not a download link; the real file needs a
 *  factorio.com account's username+token appended to a release URL from its API. Optional: unset
 *  FACTORIO_USERNAME/FACTORIO_TOKEN and these mods fall back to "download it yourself" like before. */
async function factorioDownloadUrl(pageUrl: string, version: string): Promise<string | null> {
  const user = process.env.FACTORIO_USERNAME, token = process.env.FACTORIO_TOKEN;
  if (!user || !token) return null;
  const match = /^https:\/\/mods\.factorio\.com\/mod\/([^/]+)/.exec(pageUrl);
  if (!match) return null;
  try {
    const res = await fetch(`https://mods.factorio.com/api/mods/${encodeURIComponent(match[1])}/full`);
    if (!res.ok) return null;
    const data = (await res.json()) as { releases?: { version: string; download_url: string }[] };
    const release = data.releases?.find((r) => r.version === version) ?? data.releases?.at(-1);
    if (!release) return null;
    return `https://mods.factorio.com${release.download_url}?username=${encodeURIComponent(user)}&token=${encodeURIComponent(token)}`;
  } catch {
    return null;
  }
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
  if (isSteamWorkshopPage(v.external_url)) return null;

  let fetchUrl = v.external_url;
  if (fetchUrl.startsWith("https://mods.factorio.com/mod/")) {
    const resolved = await factorioDownloadUrl(fetchUrl, v.version);
    if (!resolved) return null;
    fetchUrl = resolved;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(fetchUrl, { signal: controller.signal, headers: { "User-Agent": "modplatform-mirror/1.0" } });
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
