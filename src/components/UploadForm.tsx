"use client";
import { useRef, useState } from "react";
const CHUNK = 1024 * 1024;
export default function UploadForm() {
  const [file, setFile] = useState<File | null>(null);
  const [pct, setPct] = useState(0);
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [name, setName] = useState("");
  const input = useRef<HTMLInputElement>(null);
  async function go() {
    if (!file || !name) { setOk(false); return setMsg("Pick a file and name."); }
    setBusy(true); setMsg(""); setPct(0);
    try {
      const id = crypto.randomUUID(); const total = Math.max(1, Math.ceil(file.size / CHUNK));
      const h = { Authorization: "Bearer devtoken" };
      for (let i = 0; i < total; i++) {
        const r = await fetch(`/api/v1/upload?id=${id}&index=${i}&total=${total}`, { method: "POST", headers: h, body: file.slice(i * CHUNK, (i + 1) * CHUNK) });
        if (!r.ok) { setOk(false); return setMsg("Chunk failed: " + r.status); }
        setPct(Math.round(((i + 1) / total) * 100));
      }
      const r = await fetch(`/api/v1/upload?id=${id}&complete=1&name=${encodeURIComponent(name)}&filename=${encodeURIComponent(file.name)}`, { method: "POST", headers: h });
      const d = await r.json(); setOk(r.ok);
      setMsg(r.ok ? "Uploaded. Your mod is now pending review." : "Rejected: " + (d?.scan?.result || d?.error || r.status));
    } catch { setOk(false); setMsg("Upload failed. Check your connection."); } finally { setBusy(false); }
  }
  return (<div className="mx-auto max-w-2xl space-y-6"><div><h1 className="font-display text-3xl font-extrabold text-white">Upload a mod</h1><p className="mt-1 text-muted">Files are scanned automatically and reviewed before they go live.</p></div>
    <div className="space-y-5 rounded-2xl border border-line bg-panel p-6 shadow-soft">
      <div><label htmlFor="mname" className="mb-1.5 block text-sm font-semibold text-white">Mod name</label><input id="mname" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Better Lighting" className="input" /></div>
      <div><span className="mb-1.5 block text-sm font-semibold text-white">Mod file</span>
        <div role="button" tabIndex={0} aria-label="Choose a file or drop it here" onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); setFile(e.dataTransfer.files[0] ?? null); }} onClick={() => input.current?.click()}
          className={`cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition ${over ? "border-accent bg-accent/10" : "border-line hover:border-accent/60"}`}>
          <p className="font-display text-lg font-bold text-white">{file ? file.name : "Drag and drop your file here"}</p>
          <p className="mt-1 text-sm text-muted">{file ? `${(file.size / 1e6).toFixed(2)} MB` : "or click to browse"}</p>
          <input ref={input} type="file" hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></div></div>
      {(busy || pct > 0) && <div><div className="mb-1 flex justify-between text-xs text-muted"><span>Uploading</span><span>{pct}%</span></div><div className="h-2.5 overflow-hidden rounded-full bg-panel2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full bg-accent transition-all duration-300" style={{ width: pct + "%" }} /></div></div>}
      <button onClick={go} disabled={busy} className="btn w-full !py-3 disabled:opacity-50">{busy ? "Uploading…" : "Upload mod"}</button>
      {msg && <p role="status" className={`break-all rounded-xl p-3 text-sm ${ok ? "bg-accent/10 text-accent" : "bg-red-500/10 text-red-300"}`}>{msg}</p>}</div></div>);
}
