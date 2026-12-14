"use client";
import { useRef, useState } from "react";
const CHUNK = 1024 * 1024;
export default function UploadForm() {
  const [file, setFile] = useState<File | null>(null);
  const [pct, setPct] = useState(0);
  const [msg, setMsg] = useState("");
  const [name, setName] = useState("");
  const input = useRef<HTMLInputElement>(null);
  async function go() {
    if (!file || !name) return setMsg("Pick a file and name.");
    const id = crypto.randomUUID(); const total = Math.max(1, Math.ceil(file.size / CHUNK));
    const h = { Authorization: "Bearer devtoken" };
    for (let i = 0; i < total; i++) {
      const r = await fetch(`/api/v1/upload?id=${id}&index=${i}&total=${total}`, { method: "POST", headers: h, body: file.slice(i * CHUNK, (i + 1) * CHUNK) });
      if (!r.ok) return setMsg("Chunk failed: " + r.status);
      setPct(Math.round(((i + 1) / total) * 100));
    }
    const r = await fetch(`/api/v1/upload?id=${id}&complete=1&name=${encodeURIComponent(name)}&filename=${encodeURIComponent(file.name)}`, { method: "POST", headers: h });
    setMsg(JSON.stringify(await r.json()));
  }
  return (<div className="mx-auto max-w-xl space-y-4"><h1 className="text-2xl font-bold text-white">Upload a mod</h1>
    <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Mod name" className="w-full rounded bg-panel p-2" />
    <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); setFile(e.dataTransfer.files[0] ?? null); }} onClick={() => input.current?.click()} className="cursor-pointer rounded-lg border-2 border-dashed border-accent/50 p-10 text-center">
      {file ? `${file.name} (${(file.size / 1e6).toFixed(2)} MB)` : "Drag & drop a file here or click"}<input ref={input} type="file" hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></div>
    <div className="h-2 rounded bg-panel"><div className="h-2 rounded bg-accent" style={{ width: pct + "%" }} /></div>
    <button onClick={go} className="btn">Upload</button><p className="break-all text-sm">{msg}</p></div>);
}
