import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { db, UPLOAD_DIR } from "./db";
import { slugify, uniqueSlug } from "./queries";
import { CATEGORIES } from "./types";
import { cleanFileName } from "./filecheck";

export type VersionInput = { version: string; channel?: string; gameVersions: string[]; loaders: string[]; changelog?: string; uploadId: string };

export function validateGameLists(gameSlug: string, gv: string[], loaders: string[]) {
  const g = db().prepare("SELECT loaders,versions FROM games WHERE slug=?").get(gameSlug) as { loaders: string; versions: string } | undefined;
  if (!g) return "Unknown game";
  const L: string[] = JSON.parse(g.loaders), V: string[] = JSON.parse(g.versions);
  if (!gv.length || gv.some((x) => !V.includes(x))) return "Pick at least one valid game version";
  if (!loaders.length || loaders.some((x) => !L.includes(x))) return "Pick at least one valid loader";
  return null;
}

/** Attach an uploaded (scanned, unused) file to a mod as a new version. Returns an error string or the version id. */
export function addVersion(modId: number, userId: number, v: VersionInput, staff = false): { error: string } | { id: number } {
  const d = db();
  const mod = d.prepare("SELECT game_slug,author_id FROM mods WHERE id=?").get(modId) as { game_slug: string; author_id: number } | undefined;
  if (!mod) return { error: "Mod not found" };
  if (mod.author_id !== userId && !staff) return { error: "Not your mod" };
  const ver = v.version.trim();
  if (!/^[0-9A-Za-z][0-9A-Za-z._+-]{0,30}$/.test(ver)) return { error: "Version must be like 1.2.0" };
  if (d.prepare("SELECT 1 FROM versions WHERE mod_id=? AND version=?").get(modId, ver)) return { error: "That version already exists" };
  const e = validateGameLists(mod.game_slug, v.gameVersions, v.loaders);
  if (e) return { error: e };
  const up = d.prepare("SELECT * FROM uploads WHERE id=?").get(v.uploadId) as { user_id: number | null; file_name: string; size: number; sha256: string; path: string; scan: string; used: number } | undefined;
  if (!up || up.used) return { error: "Upload not found or already used" };
  if (up.user_id !== userId && !staff) return { error: "Upload belongs to someone else" };
  const channel = ["release", "beta", "alpha"].includes(v.channel || "") ? v.channel! : "release";
  const r = d.transaction(() => {
    d.prepare("UPDATE uploads SET used=1 WHERE id=?").run(v.uploadId);
    d.prepare("UPDATE mods SET updated_at=datetime('now') WHERE id=?").run(modId);
    return d.prepare("INSERT INTO versions(mod_id,version,channel,game_versions,loaders,changelog,file_path,file_name,size,sha256,scan) VALUES(?,?,?,?,?,?,?,?,?,?,?)")
      .run(modId, ver, channel, JSON.stringify(v.gameVersions), JSON.stringify(v.loaders), (v.changelog || "").slice(0, 5000), up.path, up.file_name, up.size, up.sha256, up.scan).lastInsertRowid;
  })();
  return { id: Number(r) };
}

export function createMod(authorId: number, f: { name: string; summary: string; description: string; category: string; game: string; license?: string; source_url?: string; issues_url?: string; premium?: boolean }, trusted: boolean): { error: string } | { id: number; slug: string; status: string } {
  const d = db();
  if (f.name.length < 3) return { error: "Name needs at least 3 characters" };
  if (!(CATEGORIES as readonly string[]).includes(f.category)) return { error: "Unknown category" };
  if (!d.prepare("SELECT 1 FROM games WHERE slug=?").get(f.game)) return { error: "Unknown game" };
  const slug = uniqueSlug(f.name);
  const status = trusted || d.prepare("SELECT 1 FROM mods WHERE author_id=? AND status='approved' LIMIT 1").get(authorId) ? "approved" : "pending";
  const id = d.prepare("INSERT INTO mods(slug,name,summary,description,category,game_slug,author_id,license,source_url,issues_url,premium,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)")
    .run(slug, f.name, f.summary, f.description, f.category, f.game, authorId, f.license || "MIT", f.source_url || "", f.issues_url || "", f.premium ? 1 : 0, status).lastInsertRowid;
  return { id: Number(id), slug, status };
}

export function saveUploadRecord(id: string, userId: number | null, fileName: string, buf: Buffer, scan: string) {
  const dir = path.join(UPLOAD_DIR, id), p = path.join(dir, "final.bin");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(p, buf);
  const sha = crypto.createHash("sha256").update(buf).digest("hex");
  db().prepare("INSERT OR REPLACE INTO uploads(id,user_id,file_name,size,sha256,path,scan) VALUES(?,?,?,?,?,?,?)").run(id, userId, cleanFileName(fileName), buf.length, sha, p, scan);
  return sha;
}

/** Counts a download once per ip and version per hour. */
export function recordDownload(modId: number, versionId: number, ip: string) {
  const d = db(), key = crypto.createHash("sha256").update(`${ip}|${versionId}`).digest("hex").slice(0, 32), now = Math.floor(Date.now() / 1000);
  const seen = d.prepare("SELECT ts FROM dl_seen WHERE key=?").get(key) as { ts: number } | undefined;
  if (seen && now - seen.ts < 3600) return false;
  d.transaction(() => {
    d.prepare("INSERT OR REPLACE INTO dl_seen(key,ts) VALUES(?,?)").run(key, now);
    d.prepare("DELETE FROM dl_seen WHERE ts<?").run(now - 3600);
    d.prepare("UPDATE versions SET downloads=downloads+1 WHERE id=?").run(versionId);
    d.prepare("INSERT INTO download_stats(mod_id,day,count) VALUES(?,date('now'),1) ON CONFLICT(mod_id,day) DO UPDATE SET count=count+1").run(modId);
  })();
  return true;
}
export { slugify };
