"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { call } from "./api-client";
import { Check, Upload } from "./Icons";
import GithubImport, { type Imported } from "./GithubImport";
type G = { slug: string; name: string; loaders: string[]; versions: string[] };
const CHUNK = 2 * 1024 * 1024, MAXB = 200 * 1024 * 1024;
const CATS = ["Gameplay", "Graphics", "Audio", "Utility", "Content", "Library"];
const lab = "mb-1.5 block text-sm font-medium text-ink";

/** Multi step publish flow. With `existing` it only adds a new version to that mod. */
export default function UploadWizard({ games, existing, premiumEnabled }: { games: G[]; existing?: { slug: string; game: string; name: string }; premiumEnabled: boolean }) {
  const r = useRouter();
  const steps = existing ? ["File", "Version", "Publish"] : ["File", "Details", "Version", "Publish"];
  const [step, setStep] = useState(0), [file, setFile] = useState<File | null>(null), [icon, setIcon] = useState<File | null>(null);
  const [gh, setGh] = useState<Imported | null>(null);
  const [shots, setShots] = useState<File[]>([]);
  const [pct, setPct] = useState(0), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false), [over, setOver] = useState(false);
  const [f, setF] = useState({ name: existing?.name ?? "", game: existing?.game ?? games[0]?.slug ?? "", category: CATS[0], summary: "", description: "", license: "MIT", source_url: "", version: "1.0.0", channel: "release", changelog: "", premium: false });
  const [gv, setGv] = useState<string[]>([]), [ld, setLd] = useState<string[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const g = games.find((x) => x.slug === f.game) ?? games[0];
  const upd = (k: string, v: string | boolean) => setF((p) => ({ ...p, [k]: v }));
  const toggle = (list: string[], set: (v: string[]) => void, v: string) => set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const last = steps.length - 1, name = steps[step];

  const picked = gh ? { name: gh.fileName, size: gh.size } : file;
  function imported(x: Imported) {
    const { repo, release } = x;
    setGh(x); setFile(null); setMsg("");
    setF((p) => ({ ...p, name: p.name || repo.name, summary: p.summary || repo.description.slice(0, 200), license: ["MIT", "Apache-2.0", "GPL-3.0"].includes(repo.license) ? repo.license : p.license, source_url: repo.url, version: release.version, channel: release.prerelease ? "beta" : "release", changelog: release.notes }));
  }
  function pick(x: File | null) { if (x && x.size > MAXB) return setMsg("That file is over 200 MB."); if (x && x.size === 0) return setMsg("That file is empty."); setMsg(""); setGh(null); setFile(x); }
  function next() {
    if (name === "File" && !picked) return setMsg("Choose a file first.");
    if (name === "Details" && (f.name.trim().length < 3 || f.summary.trim().length < 10)) return setMsg("Add a name (3+ characters) and a short summary (10+ characters).");
    if (name === "Version" && (!f.version.trim() || !gv.length || !ld.length)) return setMsg("Add a version number and pick at least one game version and loader.");
    setMsg(""); setStep(step + 1);
  }
  async function publish() {
    if (!picked) return;
    setBusy(true); setMsg(""); setPct(0);
    try {
      const id = gh?.uploadId ?? crypto.randomUUID();
      if (file) {
        const total = Math.max(1, Math.ceil(file.size / CHUNK));
        for (let i = 0; i < total; i++) {
          const res = await fetch(`/api/v1/upload?id=${id}&index=${i}&total=${total}`, { method: "POST", body: file.slice(i * CHUNK, (i + 1) * CHUNK) });
          if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Upload failed (${res.status})`);
          setPct(Math.round(((i + 1) / total) * 95));
        }
        let sum = "";
        try { if (crypto.subtle) sum = [...new Uint8Array(await crypto.subtle.digest("SHA-256", await file.arrayBuffer()))].map((b) => b.toString(16).padStart(2, "0")).join(""); } catch {}
        const done = await call(`/api/v1/upload?id=${id}&complete=1&draft=1&filename=${encodeURIComponent(file.name)}${sum ? `&sha256=${sum}` : ""}`);
        if (!done.ok) throw new Error(done.data.error || "Could not finish the upload");
      }
      let slug = existing?.slug;
      if (!slug) {
        const m = await call("/api/v1/mods", "POST", { name: f.name, summary: f.summary, description: f.description, category: f.category, game: f.game, license: f.license, source_url: f.source_url, premium: f.premium });
        if (!m.ok) throw new Error(m.data.error || "Could not create the mod");
        slug = m.data.slug as string;
      }
      const v = await call(`/api/v1/mods/${slug}/versions`, "POST", { version: f.version, channel: f.channel, gameVersions: gv, loaders: ld, changelog: f.changelog, uploadId: id });
      if (!v.ok) { if (!existing) await call(`/api/v1/mods/${slug}`, "DELETE"); throw new Error(v.data.error || "Could not add the version"); }
      if (icon) await fetch(`/api/v1/mods/${slug}/icon`, { method: "POST", headers: { "Content-Type": icon.type }, body: icon });
      const skipped: string[] = [];
      for (const s of shots) { const g = await fetch(`/api/v1/mods/${slug}/gallery`, { method: "POST", headers: { "Content-Type": s.type }, body: s }); if (!g.ok) skipped.push(`${s.name}: ${(await g.json().catch(() => ({}))).error || "failed"}`); }
      setPct(100);
      if (skipped.length) { setMsg(`Your mod is published, but some screenshots were skipped (${skipped.join("; ")}). You can add them in your dashboard.`); await new Promise((ok) => setTimeout(ok, 4000)); }
      r.push(`/dashboard/mods/${slug}?published=1`); r.refresh();
    } catch (e) { setMsg(e instanceof Error ? e.message : "Upload failed"); setBusy(false); }
  }
  return (<div className="mx-auto max-w-2xl">
    <ol className="flex items-center gap-2" aria-label="Steps">{steps.map((s, i) => <li key={s} className="flex flex-1 items-center gap-2" aria-current={i === step ? "step" : undefined}>
      <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-semibold ${i < step ? "bg-dl text-[#04140a]" : i === step ? "bg-accent text-white" : "bg-s3 text-muted"}`}>{i < step ? <Check c="h-4 w-4" /> : i + 1}</span>
      <span className={`hidden text-sm sm:block ${i === step ? "text-ink" : "text-muted"}`}>{s}</span>{i < last ? <span className="h-px flex-1 bg-line" /> : null}</li>)}</ol>
    <div className="panel mt-6 space-y-5 p-5 sm:p-6">
      {name === "File" && <><div role="button" tabIndex={0} aria-label="Choose a file or drop it here" onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && input.current?.click()} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files[0] ?? null); }} onClick={() => input.current?.click()}
        className={`cursor-pointer rounded-lg border-2 border-dashed p-10 text-center transition sm:p-14 ${over ? "border-accent bg-accent/10" : "border-line2 hover:border-accent/60"}`}>
        <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-s3 text-soft"><Upload c="h-5 w-5" /></span>
        <p className="mt-4 break-all font-medium text-ink">{picked ? picked.name : "Drag and drop your mod file here"}</p>
        <p className="mt-1 text-sm text-muted">{picked ? `${(picked.size / 1e6).toFixed(2)} MB. Click to replace.` : "or click to browse. Up to 200 MB, scanned for malware. Allowed: zip, jar, 7z, rar, dll, pak and other mod formats."}</p>
        <input ref={input} type="file" hidden onChange={(e) => pick(e.target.files?.[0] ?? null)} aria-label="Mod file" /></div><GithubImport onImport={imported} /></>}
      {name === "Details" && <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><label htmlFor="mname" className={lab}>Mod name</label><input id="mname" value={f.name} maxLength={80} onChange={(e) => upd("name", e.target.value)} className="input" /></div>
        <div><label htmlFor="g" className={lab}>Game</label><select id="g" value={f.game} onChange={(e) => { upd("game", e.target.value); setGv([]); setLd([]); }} className="input">{games.map((x) => <option key={x.slug} value={x.slug}>{x.name}</option>)}</select></div>
        <div><label htmlFor="c" className={lab}>Category</label><select id="c" value={f.category} onChange={(e) => upd("category", e.target.value)} className="input">{CATS.map((c) => <option key={c}>{c}</option>)}</select></div>
        <div className="sm:col-span-2"><label htmlFor="s" className={lab}>Short summary</label><input id="s" maxLength={200} value={f.summary} onChange={(e) => upd("summary", e.target.value)} className="input" placeholder="One sentence for search results" /></div>
        <div className="sm:col-span-2"><label htmlFor="d" className={lab}>Description</label><textarea id="d" rows={6} value={f.description} onChange={(e) => upd("description", e.target.value)} className="input !h-auto py-2" placeholder={"Use ## for headings and - for lists"} /></div>
        <div><label htmlFor="lic" className={lab}>License</label><select id="lic" value={f.license} onChange={(e) => upd("license", e.target.value)} className="input">{["MIT", "Apache-2.0", "GPL-3.0", "CC BY 4.0", "All rights reserved"].map((c) => <option key={c}>{c}</option>)}</select></div>
        <div><label htmlFor="src" className={lab}>Source URL (optional)</label><input id="src" type="text" inputMode="url" value={f.source_url} onChange={(e) => upd("source_url", e.target.value)} className="input" placeholder="https://github.com/owner/repo" /></div>
        <div className="sm:col-span-2"><label htmlFor="ic" className={lab}>Icon (optional, PNG/JPEG/WebP under 2 MB)</label><input id="ic" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => { const x = e.target.files?.[0] ?? null; setIcon(x && x.size <= 2_000_000 ? x : null); if (x && x.size > 2_000_000) setMsg("Icon is over 2 MB."); }} className="text-sm text-muted file:mr-3 file:rounded-md file:border file:border-line2 file:bg-s2 file:px-3 file:py-1.5 file:text-ink" /></div>
        <div className="sm:col-span-2"><label htmlFor="shots" className={lab}>Screenshots (optional, up to 8, PNG/JPEG/WebP under 8 MB)</label><input id="shots" type="file" multiple accept="image/png,image/jpeg,image/webp" onChange={(e) => { const all = [...(e.target.files ?? [])], ok = all.filter((x) => x.size <= 8 * 1024 * 1024).slice(0, 8); setShots(ok); setMsg(ok.length < all.length ? "Some images were skipped: at most 8, each under 8 MB." : ""); }} className="text-sm text-muted file:mr-3 file:rounded-md file:border file:border-line2 file:bg-s2 file:px-3 file:py-1.5 file:text-ink" /><p className="mt-1.5 text-xs text-muted">The first screenshot becomes the cover of your mod. Mods with screenshots and an icon stand out.</p></div>
        <label className={`sm:col-span-2 flex items-start gap-3 rounded-md border border-line p-3 text-sm ${premiumEnabled ? "" : "opacity-60"}`}><input type="checkbox" disabled={!premiumEnabled} checked={f.premium} onChange={(e) => upd("premium", e.target.checked)} className="mt-1" /><span><span className="font-medium text-ink">Make this a Plus mod</span><br /><span className="text-muted">{premiumEnabled ? "Only Plus members can download it. You earn from the shared pool." : "Available once payments go live. See the Premium page."}</span></span></label></div>}
      {name === "Version" && <div className="grid gap-4 sm:grid-cols-2">
        <div><label htmlFor="v" className={lab}>Version number</label><input id="v" value={f.version} onChange={(e) => upd("version", e.target.value)} className="input" /></div>
        <div><label htmlFor="ch" className={lab}>Release channel</label><select id="ch" value={f.channel} onChange={(e) => upd("channel", e.target.value)} className="input"><option>release</option><option>beta</option><option>alpha</option></select></div>
        <fieldset className="sm:col-span-2"><legend className={lab}>Game versions</legend><div className="flex flex-wrap gap-2">{g?.versions.map((v) => <label key={v} className={`chip cursor-pointer ${gv.includes(v) ? "!border-accent !bg-accent/15 !text-ink" : ""}`}><input type="checkbox" className="sr-only" checked={gv.includes(v)} onChange={() => toggle(gv, setGv, v)} />{v}</label>)}</div></fieldset>
        <fieldset className="sm:col-span-2"><legend className={lab}>Loaders</legend><div className="flex flex-wrap gap-2">{g?.loaders.map((v) => <label key={v} className={`chip cursor-pointer ${ld.includes(v) ? "!border-accent !bg-accent/15 !text-ink" : ""}`}><input type="checkbox" className="sr-only" checked={ld.includes(v)} onChange={() => toggle(ld, setLd, v)} />{v}</label>)}</div></fieldset>
        <div className="sm:col-span-2"><label htmlFor="cl" className={lab}>Changelog</label><textarea id="cl" rows={4} value={f.changelog} onChange={(e) => upd("changelog", e.target.value)} className="input !h-auto py-2" placeholder="What changed in this version?" /></div></div>}
      {name === "Publish" && <dl className="divide-y divide-line text-sm">{[["File", picked?.name ?? ""], ["Size", picked ? (picked.size / 1e6).toFixed(2) + " MB" : ""], ...(existing ? [["Mod", existing.name]] : [["Name", f.name], ["Game", g?.name ?? ""], ["Category", f.category]]), ["Version", `${f.version} (${f.channel})`], ["Game versions", gv.join(", ")], ["Loaders", ld.join(", ")]].map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2.5"><dt className="text-muted">{k}</dt><dd className="break-all text-right text-ink">{v}</dd></div>)}</dl>}
      {(busy || pct > 0) && <div><div className="mb-1 flex justify-between text-xs text-muted"><span>Uploading</span><span className="tnum">{pct}%</span></div><div className="h-2 overflow-hidden rounded-full bg-s3" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div className="h-full bg-accent transition-all" style={{ width: pct + "%" }} /></div></div>}
      <p role="alert" className={msg ? "break-words rounded-md border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300" : "sr-only"}>{msg}</p>
      <div className="flex justify-between gap-3">{step > 0 ? <button className="btn-ghost" disabled={busy} onClick={() => { setMsg(""); setStep(step - 1); }}>Back</button> : <span />}
        {step < last ? <button className="btn" onClick={next}>Continue</button> : <button onClick={publish} disabled={busy} className="btn">{busy ? "Uploading..." : existing ? "Publish version" : "Publish mod"}</button>}</div></div></div>);
}
