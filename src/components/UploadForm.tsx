"use client";
import { useRef, useState } from "react";
import { GAME_LIST } from "@/lib/data";
import { CATEGORIES } from "@/lib/types";
import { Check, Upload } from "./Icons";
const CHUNK = 1024 * 1024;
const STEPS = ["File", "Details", "Review"];
export default function UploadForm() {
  const [step, setStep] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [pct, setPct] = useState(0);
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [name, setName] = useState("");
  const [game, setGame] = useState(GAME_LIST[0].name);
  const [cat, setCat] = useState<string>(CATEGORIES[0]);
  const [ver, setVer] = useState("1.0.0");
  const [sum, setSum] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const next = () => { if (step === 0 && !file) { setOk(false); return setMsg("Choose a file first."); } if (step === 1 && !name.trim()) { setOk(false); return setMsg("Give your mod a name."); } setMsg(""); setStep(step + 1); };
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
  const lab = "mb-1.5 block text-sm font-medium text-ink";
  return (<div className="mx-auto max-w-2xl"><p className="eyebrow">Upload</p><h1 className="mt-1 text-3xl">Publish a mod</h1><p className="mt-2 text-muted">Files are scanned automatically and reviewed before they go live.</p>
    <ol className="mt-8 flex items-center gap-2" aria-label="Steps">{STEPS.map((s, i) => <li key={s} className="flex flex-1 items-center gap-2" aria-current={i === step ? "step" : undefined}>
      <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-semibold ${i < step ? "bg-dl text-[#04140a]" : i === step ? "bg-accent text-white" : "bg-s3 text-muted"}`}>{i < step ? <Check c="h-3.5 w-3.5" /> : i + 1}</span><span className={`text-sm ${i === step ? "text-ink" : "text-muted"}`}>{s}</span>{i < 2 && <span className="h-px flex-1 bg-line2" />}</li>)}</ol>
    <div className="panel mt-6 space-y-5 p-5 sm:p-6">
      {step === 0 && <div role="button" tabIndex={0} aria-label="Choose a file or drop it here" onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); setFile(e.dataTransfer.files[0] ?? null); }} onClick={() => input.current?.click()}
        className={`cursor-pointer rounded-lg border-2 border-dashed p-10 text-center transition sm:p-14 ${over ? "border-accent bg-accent/10" : "border-line2 hover:border-accent/60"}`}>
        <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-s3 text-soft"><Upload c="h-5 w-5" /></span>
        <p className="mt-4 break-all font-medium text-ink">{file ? file.name : "Drag and drop your file here"}</p>
        <p className="mt-1 text-sm text-muted">{file ? `${(file.size / 1e6).toFixed(2)} MB. Click to replace.` : "or click to browse. Max 200 MB."}</p>
        <input ref={input} type="file" hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></div>}
      {step === 1 && <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><label htmlFor="mname" className={lab}>Mod name</label><input id="mname" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Better Lighting" className="input" /></div>
        <div><label htmlFor="g" className={lab}>Game</label><select id="g" value={game} onChange={(e) => setGame(e.target.value)} className="input">{GAME_LIST.map((g) => <option key={g.slug}>{g.name}</option>)}</select></div>
        <div><label htmlFor="c" className={lab}>Category</label><select id="c" value={cat} onChange={(e) => setCat(e.target.value)} className="input">{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
        <div><label htmlFor="v" className={lab}>Version</label><input id="v" value={ver} onChange={(e) => setVer(e.target.value)} className="input" /></div>
        <div className="sm:col-span-2"><label htmlFor="s" className={lab}>Short summary</label><textarea id="s" rows={3} value={sum} onChange={(e) => setSum(e.target.value)} placeholder="One or two sentences about what your mod does" className="input !h-auto py-2" /></div></div>}
      {step === 2 && <><dl className="divide-y divide-line text-sm">{[["File", file?.name ?? ""], ["Size", file ? (file.size / 1e6).toFixed(2) + " MB" : ""], ["Name", name], ["Game", game], ["Category", cat], ["Version", ver]].map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2.5"><dt className="text-muted">{k}</dt><dd className="break-all text-right text-ink">{v}</dd></div>)}</dl>
        {(busy || pct > 0) && <div><div className="mb-1 flex justify-between text-xs text-muted"><span>Uploading</span><span className="tnum">{pct}%</span></div><div className="h-2 overflow-hidden rounded-full bg-s3" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full bg-accent transition-all duration-300" style={{ width: pct + "%" }} /></div></div>}</>}
      {msg && <p role="status" className={`break-all rounded-md border p-3 text-sm ${ok ? "border-dl/40 bg-dl/10 text-dl2" : "border-red-500/30 bg-red-500/10 text-red-300"}`}>{msg}</p>}
      <div className="flex justify-between gap-3">{step > 0 ? <button className="btn-ghost" disabled={busy} onClick={() => { setMsg(""); setStep(step - 1); }}>Back</button> : <span />}
        {step < 2 ? <button className="btn" onClick={next}>Continue</button> : <button onClick={go} disabled={busy} className="btn">{busy ? "Uploading..." : "Publish mod"}</button>}</div></div></div>);
}
