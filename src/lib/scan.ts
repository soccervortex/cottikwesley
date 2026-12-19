import fs from "node:fs";
import { db } from "./db";
import { analyzeStatic, type Finding } from "./scan-static";
import { scanBuffer } from "./moderation";
import { slugify } from "./queries";

export type ScanRow = { version_id: number; status: string; level: string; sha256: string; file_type: string; static_findings: string; vt_state: string; vt_malicious: number; vt_suspicious: number; vt_engines: number; vt_link: string; clamav: string; finished_at: string | null };
const VT = "https://www.virustotal.com/api/v3";
export const vtEnabled = () => !!process.env.VIRUSTOTAL_API_KEY;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type VtOut = { state: "clean" | "suspicious" | "malicious" | "skipped" | "error" | "pending"; malicious: number; suspicious: number; engines: number; link: string };
const vtStats = (j: any): VtOut | null => {
  const st = j?.data?.attributes?.last_analysis_stats || j?.data?.attributes?.stats; if (!st) return null;
  const malicious = Number(st.malicious || 0), suspicious = Number(st.suspicious || 0), engines = malicious + suspicious + Number(st.harmless || 0) + Number(st.undetected || 0);
  return { state: malicious >= 3 ? "malicious" : malicious >= 1 || suspicious >= 3 ? "suspicious" : "clean", malicious, suspicious, engines, link: "" };
};
/** VirusTotal: hash lookup first, upload when unknown, poll for the report. Never throws: falls back to "skipped" or "error". */
export async function virusTotal(buf: Buffer, sha256: string, fileName: string): Promise<VtOut> {
  const key = process.env.VIRUSTOTAL_API_KEY, base = { malicious: 0, suspicious: 0, engines: 0, link: "" };
  if (!key) return { state: "skipped", ...base };
  const h = { "x-apikey": key }, link = `https://www.virustotal.com/gui/file/${sha256}`;
  try {
    let r = await fetch(`${VT}/files/${sha256}`, { headers: h });
    if (r.ok) { const s = vtStats(await r.json()); if (s) return { ...s, link }; }
    else if (r.status !== 404) return { state: "error", ...base };
    let target = `${VT}/files`;
    if (buf.length > 32 * 1024 * 1024) { const u = await fetch(`${VT}/files/upload_url`, { headers: h }); if (!u.ok) return { state: "error", ...base }; target = (await u.json()).data; }
    const fd = new FormData(); fd.append("file", new Blob([new Uint8Array(buf)]), fileName);
    r = await fetch(target, { method: "POST", headers: h, body: fd });
    if (!r.ok) return { state: "error", ...base };
    const id = (await r.json()).data?.id as string;
    for (let i = 0; i < 12; i++) {
      await sleep(15_000);
      const a = await fetch(`${VT}/analyses/${encodeURIComponent(id)}`, { headers: h });
      if (!a.ok) continue; const j = await a.json();
      if (j.data?.attributes?.status === "completed") { const s = vtStats(j); if (s) return { ...s, link }; }
    }
    return { state: "pending", ...base, link };
  } catch (e) { console.error("[scan] VirusTotal failed:", e instanceof Error ? e.message : e); return { state: "error", ...base }; }
}

/** Runs the whole pipeline for one version and stores the result. Versions stay hidden (scan_status<>'clean') until it finishes clean or staff approve. */
export async function runScan(versionId: number): Promise<void> {
  const d = db();
  try {
    const v = (await d.prepare("SELECT v.id,v.mod_id,v.file_path,v.file_name,m.game_slug FROM versions v JOIN mods m ON m.id=v.mod_id WHERE v.id=?").get(versionId)) as { id: number; mod_id: number; file_path: string | null; file_name: string; game_slug: string } | undefined;
    if (!v) return;
    await d.prepare("UPDATE version_scans SET attempts=attempts+1 WHERE version_id=?").run(versionId);
    if (!v.file_path || !fs.existsSync(v.file_path)) return void (await finish(versionId, "flagged", "none", { sha256: "", file_type: "missing" }, [{ severity: "high", code: "no-file", message: "File missing on server." }], { state: "error", malicious: 0, suspicious: 0, engines: 0, link: "" }, ""));
    const buf = fs.readFileSync(v.file_path), st = analyzeStatic(v.file_name, buf), clam = await scanBuffer(buf);
    const findings: Finding[] = [...st.findings];
    if (!clam.clean) findings.push({ severity: "high", code: "antivirus", message: clam.result });
    const vt = st.verdict === "flagged" || !clam.clean ? { state: "skipped" as const, malicious: 0, suspicious: 0, engines: 0, link: "" } : await virusTotal(buf, st.sha256, v.file_name);
    let status: string = !clam.clean ? "flagged" : st.verdict;
    if (vt.state === "malicious") status = "flagged"; else if ((vt.state === "suspicious" || vt.state === "pending") && status === "clean") status = "review";
    const level = status === "clean" ? (vt.state === "clean" ? "verified" : "basic") : "none";
    await finish(versionId, status, level, { sha256: st.sha256, file_type: st.fileType }, findings, vt, clam.result);
    if (status === "clean") await linkHints(versionId, v.mod_id, v.game_slug, st.depHints);
  } catch (e) {
    console.error("[scan] pipeline error:", e);
    await d.prepare("UPDATE version_scans SET status='review',finished_at=mp_now() WHERE version_id=?").run(versionId).catch(() => {});
    await d.prepare("UPDATE versions SET scan_status='review' WHERE id=?").run(versionId).catch(() => {});
  }
}
async function finish(id: number, status: string, level: string, info: { sha256: string; file_type: string }, findings: Finding[], vt: VtOut, clamav: string) {
  const d = db();
  await d.tx(async () => {
    await d.prepare("UPDATE version_scans SET status=?,level=?,sha256=?,file_type=?,static_findings=?,vt_state=?,vt_malicious=?,vt_suspicious=?,vt_engines=?,vt_link=?,clamav=?,finished_at=mp_now() WHERE version_id=?")
      .run(status, level, info.sha256, info.file_type, JSON.stringify(findings), vt.state, vt.malicious, vt.suspicious, vt.engines, vt.link, clamav, id);
    await d.prepare("UPDATE versions SET scan_status=? WHERE id=?").run(status, id);
  });
}
/** Dependencies found inside the file (fabric.mod.json, mods.toml, Thunderstore manifest) are linked when a matching published mod exists for the same game. */
async function linkHints(versionId: number, modId: number, game: string, hints: string[]) {
  for (const h of hints) {
    const m = (await db().prepare("SELECT id FROM mods WHERE game_slug=? AND status='approved' AND id<>? AND slug IN (?,?)").get(game, modId, slugify(h), h.toLowerCase())) as { id: number } | undefined;
    if (m) await db().prepare("INSERT INTO version_deps(version_id,dep_mod_id,kind,range) VALUES(?,?,'required','*') ON CONFLICT DO NOTHING").run(versionId, m.id);
  }
}
/** Called at startup: continues scans that were interrupted by a restart. */
export async function resumeScans() {
  const rows = (await db().prepare("SELECT id FROM versions WHERE scan_status='pending' ORDER BY id LIMIT 50").all()) as { id: number }[];
  for (const r of rows) void runScan(r.id);
}
export const scanOf = async (versionId: number) => (await db().prepare("SELECT * FROM version_scans WHERE version_id=?").get(versionId)) as ScanRow | undefined;
export const scansOfMod = async (modId: number) => (await db().prepare("SELECT s.* FROM version_scans s JOIN versions v ON v.id=s.version_id WHERE v.mod_id=?").all(modId)) as ScanRow[];
