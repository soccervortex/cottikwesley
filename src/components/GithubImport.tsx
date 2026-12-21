"use client";
import { useState } from "react";
import { call } from "./api-client";
import type { RepoInfo, Release } from "@/lib/github-release";

export type Imported = { uploadId: string; fileName: string; size: number; repo: RepoInfo; release: Release };
const lab = "mb-1.5 block text-sm font-medium text-ink";

export default function GithubImport({ onImport }: { onImport: (x: Imported) => void }) {
  const [url, setUrl] = useState(""), [repo, setRepo] = useState<RepoInfo | null>(null), [busy, setBusy] = useState(""), [msg, setMsg] = useState("");
  async function load() {
    setBusy("Checking..."); setMsg("");
    const r = await call("/api/v1/github", "POST", { repo: url });
    setBusy(""); if (!r.ok) { setRepo(null); return setMsg(r.data.error || "Could not read the repository"); }
    setRepo(r.data as RepoInfo);
  }
  async function take(release: Release, assetId: number) {
    if (!repo) return;
    setBusy("Importing and scanning..."); setMsg("");
    const r = await call("/api/v1/github", "POST", { repo: repo.url, assetId });
    setBusy(""); if (!r.ok) return setMsg(r.data.error || "Import failed");
    onImport({ uploadId: r.data.id, fileName: r.data.fileName, size: r.data.size, repo, release });
  }
  return (<div className="rounded-lg border border-line p-4">
    <label htmlFor="ghr" className={lab}>Or import a GitHub release</label>
    <div className="flex gap-2"><input id="ghr" value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === "Enter" && load()} className="input" placeholder="https://github.com/owner/repo" /><button type="button" className="btn-ghost shrink-0" disabled={!!busy || !url.trim()} onClick={load}>Find releases</button></div>
    {repo && !repo.verified && <div className="mt-4 text-sm text-muted">{repo.fork ? <p>This repository is a fork. Forks cannot be imported.</p> : <>
      <p>Prove this is your repository: add a file named <code className="text-ink">.modplatform</code> to its root with this line, then check again.</p>
      <code className="mt-2 block select-all break-all rounded-md bg-s2 px-3 py-2 text-ink">{repo.code}</code>
      <button type="button" className="btn-ghost mt-3" disabled={!!busy} onClick={load}>Check again</button></>}</div>}
    {repo?.verified && <ul className="mt-4 divide-y divide-line text-sm">{repo.releases.every((x) => !x.assets.length) ? <li className="py-2 text-muted">No releases with attached files yet. Add a file to a GitHub release first.</li> : repo.releases.flatMap((rel) => rel.assets.map((a) => <li key={a.id} className="flex items-center justify-between gap-3 py-2"><span className="min-w-0 break-all"><span className="text-ink">{a.name}</span> <span className="text-muted">{rel.tag} · {(a.size / 1e6).toFixed(2)} MB</span></span><button type="button" className="btn-ghost shrink-0" disabled={!!busy} onClick={() => take(rel, a.id)}>Import</button></li>))}</ul>}
    <p role="status" className="mt-2 text-sm text-muted">{busy}</p>
    <p role="alert" className={msg ? "break-words text-sm text-red-300" : "sr-only"}>{msg}</p>
  </div>);
}
