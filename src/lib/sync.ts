import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import { db } from "./db";
import { versionsOf } from "./queries";
import { ensureMirrored } from "./mirror";

/** Server side of the mobile to desktop queue. See docs/desktop-sync.md. */
export type Device = { id: number; user_id: number; name: string; kind: string };
const sha = (t: string) => crypto.createHash("sha256").update(t).digest("hex");
export const MAX_OPEN = 200, MAX_DEVICES = 10;

export async function createDevice(userId: number, name: string, kind: string): Promise<{ id: number; token: string } | { error: string }> {
  const n = ((await db().prepare("SELECT COUNT(*) c FROM devices WHERE user_id=? AND revoked=0").get(userId)) as { c: number }).c;
  if (n >= MAX_DEVICES) return { error: `At most ${MAX_DEVICES} devices. Remove one first.` };
  const token = "mpd_" + crypto.randomBytes(32).toString("hex");
  const r = await db().prepare("INSERT INTO devices(user_id,name,kind,token_hash) VALUES(?,?,?,?)").run(userId, name, kind === "mobile" ? "mobile" : "desktop", sha(token));
  return { id: Number(r.lastInsertRowid), token };
}
export const listDevices = (userId: number) => db().prepare("SELECT id,name,kind,last_seen,created_at FROM devices WHERE user_id=? AND revoked=0 ORDER BY id").all(userId) as Promise<{ id: number; name: string; kind: string; last_seen: string | null; created_at: string }[]>;
export async function revokeDevice(userId: number, id: number) { return (await db().prepare("UPDATE devices SET revoked=1 WHERE id=? AND user_id=?").run(id, userId)).changes > 0; }

/** Resolves a device bearer token (mpd_...). Banned owners are refused. Updates last_seen. */
export async function deviceFromReq(req: NextRequest): Promise<Device | null> {
  const t = (req.headers.get("authorization") || "").replace(/^Bearer /, "");
  if (!t.startsWith("mpd_") || t.length > 100) return null;
  const d = (await db().prepare("SELECT d.id,d.user_id,d.name,d.kind FROM devices d JOIN users u ON u.id=d.user_id WHERE d.token_hash=? AND d.revoked=0 AND u.banned=0").get(sha(t))) as Device | undefined;
  if (!d) return null;
  await db().prepare("UPDATE devices SET last_seen=datetime('now') WHERE id=?").run(d.id);
  return d;
}

export async function enqueue(userId: number, slug: string, deviceId?: number | null): Promise<{ error: string; status: number } | { id: number; created: boolean }> {
  const d = db();
  const m = (await d.prepare("SELECT id FROM mods WHERE slug=? AND status='approved'").get(slug)) as { id: number } | undefined;
  if (!m) return { error: "Mod not found", status: 404 };
  if (deviceId && !(await d.prepare("SELECT 1 FROM devices WHERE id=? AND user_id=? AND revoked=0").get(deviceId, userId))) return { error: "Unknown device", status: 404 };
  const open = ((await d.prepare("SELECT COUNT(*) c FROM sync_queue WHERE user_id=? AND status IN ('queued','delivered')").get(userId)) as { c: number }).c;
  if (open >= MAX_OPEN) return { error: "Queue is full. Clear finished items first.", status: 429 };
  const r = await d.prepare("INSERT OR IGNORE INTO sync_queue(user_id,mod_id,device_id) VALUES(?,?,?)").run(userId, m.id, deviceId || null);
  if (r.changes) return { id: Number(r.lastInsertRowid), created: true };
  const ex = (await d.prepare("SELECT id FROM sync_queue WHERE user_id=? AND mod_id=? AND COALESCE(device_id,0)=? AND status IN ('queued','delivered')").get(userId, m.id, deviceId || 0)) as { id: number };
  return { id: ex.id, created: false };
}

type Row = { id: number; status: string; error: string; created_at: string; updated_at: string; mod_id: number; version_id: number | null; slug: string; name: string; game: string; game_slug: string; device_id: number | null };
const SELECT = "SELECT q.id,q.status,q.error,q.created_at,q.updated_at,q.mod_id,q.version_id,q.device_id,m.slug,m.name,g.name AS game,g.slug AS game_slug FROM sync_queue q JOIN mods m ON m.id=q.mod_id JOIN games g ON g.slug=m.game_slug";

/** mirror=true also fetches and caches an externally hosted file so it can be installed with a
 *  verified checksum, same as one we host ourselves (see lib/mirror.ts). Only the device polling
 *  path does this: the website's own queue page must stay fast, so it reports whatever is already
 *  known without fetching anything on its own. */
async function present(r: Row, mirror: boolean) {
  const vs = await versionsOf(r.mod_id), v = (r.version_id ? vs.find((x) => x.id === r.version_id) : null) ?? vs.find((x) => x.channel === "release") ?? vs[0];
  let directFile = !!v?.file_path, sha256 = v?.sha256 || null;
  if (v && !directFile && v.external_url) {
    if (mirror) {
      const mirrored = await ensureMirrored(v);
      if (mirrored) { directFile = true; sha256 = mirrored.sha256; }
    } else if (v.mirror_path && v.mirror_expires_at > Date.now()) { directFile = true; sha256 = v.mirror_sha256; }
  }
  return {
    id: r.id, status: r.status, error: r.error, created_at: r.created_at, updated_at: r.updated_at, device_id: r.device_id,
    mod: { slug: r.slug, name: r.name, game: r.game, game_slug: r.game_slug },
    version: v ? { id: v.id, version: v.version, file_name: v.file_name, size: v.size, sha256, loaders: v.loaders, game_versions: v.game_versions, direct_file: directFile } : null,
    download_url: v ? `/api/v1/download?slug=${encodeURIComponent(r.slug)}&version=${encodeURIComponent(v.version)}` : null,
  };
}
/** Items a desktop client should install now. Marks queued items as delivered. */
export async function openFor(dev: Device) {
  const rows = (await db().prepare(`${SELECT} WHERE q.user_id=? AND q.status IN ('queued','delivered') AND (q.device_id IS NULL OR q.device_id=?) ORDER BY q.id LIMIT 100`).all(dev.user_id, dev.id)) as Row[];
  if (rows.length) await db().prepare("UPDATE sync_queue SET status='delivered',updated_at=datetime('now') WHERE status='queued' AND id=ANY(?)").run(rows.map((r) => r.id));
  return Promise.all(rows.map((r) => present({ ...r, status: "delivered" }, true)));
}
export async function itemsOf(userId: number) { return Promise.all(((await db().prepare(`${SELECT} WHERE q.user_id=? ORDER BY q.id DESC LIMIT 50`).all(userId)) as Row[]).map((r) => present(r, false))); }

/** Device reports the result. Only open items of that device's owner can be acknowledged. */
export async function ack(dev: Device, id: number, status: string, error: string) {
  if (!["done", "failed"].includes(status)) return { error: "status must be done or failed", code: 400 };
  const r = await db().prepare("UPDATE sync_queue SET status=?,error=?,updated_at=datetime('now') WHERE id=? AND user_id=? AND status IN ('queued','delivered') AND (device_id IS NULL OR device_id=?)").run(status, status === "failed" ? error.slice(0, 300) : "", id, dev.user_id, dev.id);
  return r.changes ? { ok: true } : { error: "Item not found or already finished", code: 404 };
}
/** The owner cancels an open item or retries a failed one from the website. */
export async function userAction(userId: number, id: number, action: string) {
  const sql = action === "cancel" ? "UPDATE sync_queue SET status='cancelled',updated_at=datetime('now') WHERE id=? AND user_id=? AND status IN ('queued','delivered')"
    : action === "retry" ? "UPDATE sync_queue SET status='queued',error='',updated_at=datetime('now') WHERE id=? AND user_id=? AND status IN ('failed','cancelled')" : "";
  if (!sql) return { error: "action must be cancel or retry", code: 400 };
  return (await db().prepare(sql).run(id, userId)).changes ? { ok: true } : { error: "Nothing to change", code: 404 };
}
