import type { ScanRow } from "@/lib/scan";
type F = { severity: string; code: string; message: string };
const label = (s?: ScanRow, status?: string) => {
  const st = s?.status ?? status ?? "pending";
  if (st === "clean" && s?.level === "verified") return ["Verified Safe", "border-dl/40 bg-dl/10 text-dl2"] as const;
  if (st === "clean") return ["Basic checks passed", "border-line bg-white/5 text-soft"] as const;
  if (st === "flagged") return ["Blocked", "border-red-500/30 bg-red-500/10 text-red-300"] as const;
  if (st === "review") return ["In review", "border-amber-400/30 bg-amber-400/10 text-amber-200"] as const;
  return ["Scanning", "border-amber-400/30 bg-amber-400/10 text-amber-200"] as const;
};
/** Small badge for a version row. */
export function ScanBadge({ s, status }: { s?: ScanRow; status?: string }) { const [t, c] = label(s, status); return <span className={`ml-2 inline-block rounded-full border px-2 py-0.5 text-xs ${c}`}>{t}</span>; }
/** Public security panel with scan details for one version. */
export function ScanPanel({ s, version, status }: { s?: ScanRow; version: string; status?: string }) {
  const [t, c] = label(s, status), f: F[] = s ? JSON.parse(s.static_findings || "[]") : [];
  return (<div className="panel p-5 text-sm"><h2 className="mb-3 text-base">Security</h2><p className={`inline-block rounded-full border px-3 py-1 font-medium ${c}`}>{t}</p>
    <p className="mt-2 text-xs text-muted">Version {version}{s?.finished_at ? `, scanned ${s.finished_at.slice(0, 10)}` : ""}</p>
    {s ? <dl className="mt-3 space-y-1.5 text-xs"><div className="flex justify-between gap-3"><dt className="text-muted">VirusTotal</dt><dd className="text-soft">{s.vt_state === "skipped" ? "not available" : s.vt_state === "error" ? "unreachable" : s.vt_state === "pending" ? "report pending" : <a className="text-accent2 underline" rel="noopener noreferrer nofollow" href={s.vt_link || "https://www.virustotal.com"}>{s.vt_malicious} of {s.vt_engines} flag it</a>}</dd></div>
      <div className="flex justify-between gap-3"><dt className="text-muted">File type</dt><dd className="text-soft">{s.file_type || "unknown"}</dd></div>
      <div className="flex justify-between gap-3"><dt className="text-muted">Static checks</dt><dd className="text-soft">{f.filter((x) => x.severity !== "info").length ? `${f.filter((x) => x.severity !== "info").length} notes` : "passed"}</dd></div>
      <div><dt className="text-muted">SHA-256</dt><dd className="break-all font-mono text-[11px] text-soft">{s.sha256}</dd></div></dl> : null}
    {f.length ? <ul className="mt-3 space-y-1 text-xs text-muted">{f.map((x, i) => <li key={i}><span className="uppercase text-dim">{x.severity}</span> {x.message}</li>)}</ul> : null}
    <p className="mt-3 text-xs text-dim">Automated checks reduce risk but are no guarantee. Report problems with the report button.</p></div>);
}
