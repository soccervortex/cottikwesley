"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { call } from "./api-client";
const lab = "mb-1.5 block text-sm font-medium text-ink";
export function EditModForm({ m }: { m: { slug: string; name: string; summary: string; description: string; category: string; license: string; source_url: string; issues_url: string } }) {
  const r = useRouter(); const [msg, setMsg] = useState(""); const [ok, setOk] = useState(false);
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget));
    const res = await call(`/api/v1/mods/${m.slug}`, "PATCH", f); setOk(res.ok); setMsg(res.ok ? "Saved." : res.data.error || "Failed"); if (res.ok) r.refresh();
  }
  async function icon(file?: File) {
    if (!file) return;
    const res = await fetch(`/api/v1/mods/${m.slug}/icon`, { method: "POST", headers: { "Content-Type": file.type }, body: file });
    const d = await res.json().catch(() => ({})); setOk(res.ok); setMsg(res.ok ? "Icon updated." : d.error || "Failed"); if (res.ok) r.refresh();
  }
  async function del() {
    if (!confirm(`Delete ${m.name} and all its files? This cannot be undone.`)) return;
    const res = await call(`/api/v1/mods/${m.slug}`, "DELETE"); if (res.ok) { r.push("/dashboard"); r.refresh(); } else setMsg(res.data.error || "Failed");
  }
  return (<form onSubmit={save} className="panel grid gap-4 p-5 sm:grid-cols-2">
    <div className="sm:col-span-2"><label htmlFor="en" className={lab}>Name</label><input id="en" name="name" defaultValue={m.name} className="input" /></div>
    <div className="sm:col-span-2"><label htmlFor="es" className={lab}>Summary</label><input id="es" name="summary" defaultValue={m.summary} maxLength={200} className="input" /></div>
    <div className="sm:col-span-2"><label htmlFor="ed" className={lab}>Description</label><textarea id="ed" name="description" rows={8} defaultValue={m.description} className="input !h-auto py-2" /></div>
    <div><label htmlFor="ec" className={lab}>Category</label><select id="ec" name="category" defaultValue={m.category} className="input">{["Gameplay", "Graphics", "Audio", "Utility", "Content", "Library"].map((c) => <option key={c}>{c}</option>)}</select></div>
    <div><label htmlFor="el" className={lab}>License</label><input id="el" name="license" defaultValue={m.license} className="input" /></div>
    <div><label htmlFor="eu" className={lab}>Source URL</label><input id="eu" name="source_url" defaultValue={m.source_url} placeholder="https://github.com/owner/repo" className="input" /></div>
    <div><label htmlFor="ei" className={lab}>Issues URL</label><input id="ei" name="issues_url" defaultValue={m.issues_url} className="input" /></div>
    <div className="sm:col-span-2"><label htmlFor="eic" className={lab}>Replace icon</label><input id="eic" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => icon(e.target.files?.[0])} className="text-sm text-muted file:mr-3 file:rounded-md file:border file:border-line2 file:bg-s2 file:px-3 file:py-1.5 file:text-ink" /></div>
    <p role="status" className={`sm:col-span-2 text-sm ${ok ? "text-dl2" : "text-red-300"}`}>{msg}</p>
    <div className="flex gap-3 sm:col-span-2"><button className="btn">Save changes</button><button type="button" onClick={del} className="btn-ghost !border-red-500/40 !text-red-300">Delete mod</button></div></form>);
}
export function SettingsForm({ bio, github = "", paypal = "" }: { bio: string; github?: string; paypal?: string }) {
  const [msg, setMsg] = useState("");
  return (<form onSubmit={async (e) => { e.preventDefault(); const res = await call("/api/v1/me", "PATCH", { bio: new FormData(e.currentTarget).get("bio"), github: new FormData(e.currentTarget).get("github"), paypal: new FormData(e.currentTarget).get("paypal") }); setMsg(res.ok ? "Saved." : res.data.error || "Failed"); }} className="panel space-y-4 p-5">
    <div><label htmlFor="bio" className={lab}>Bio</label><textarea id="bio" name="bio" rows={3} maxLength={300} defaultValue={bio} className="input !h-auto py-2" /></div><div><label htmlFor="gh" className={lab}>GitHub link</label><input id="gh" name="github" defaultValue={github} placeholder="https://github.com/name" className="input" /></div><div><label htmlFor="pp" className={lab}>PayPal.me link for tips (optional)</label><input id="pp" name="paypal" defaultValue={paypal} placeholder="https://paypal.me/yourname" className="input" /></div><p role="status" className="text-sm text-dl2">{msg}</p><button className="btn">Save</button></form>);
}
export function ModerateButtons({ slug }: { slug: string }) {
  const r = useRouter();
  const act = async (approve: boolean) => { const reason = approve ? "" : prompt("Reason for rejecting (shown to the creator)") ?? ""; if (!approve && !reason) return; await call("/api/v1/moderation", "PATCH", { slug, approve, reason }); r.refresh(); };
  return <div className="flex gap-2"><button className="btn-dl" onClick={() => act(true)}>Approve</button><button className="btn-ghost" onClick={() => act(false)}>Reject</button></div>;
}
export function ReportButtons({ id, type }: { id: number; type: string }) {
  const r = useRouter();
  const act = async (hide: boolean) => { await call("/api/v1/moderation", "PATCH", { report: id, resolve: true, hide }); r.refresh(); };
  return <div className="flex gap-2"><button className="btn-ghost" onClick={() => act(false)}>Dismiss</button><button className="btn" onClick={() => act(true)}>{type === "comment" ? "Hide comment" : "Remove mod"}</button></div>;
}

export function GalleryManager({ slug, images }: { slug: string; images: { id: number; url: string }[] }) {
  const r = useRouter(); const [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  async function add(file?: File) {
    if (!file) return; setBusy(true); setMsg("");
    try { const res = await fetch(`/api/v1/mods/${slug}/gallery`, { method: "POST", headers: { "Content-Type": file.type || "application/octet-stream" }, body: file }); const d = await res.json().catch(() => ({})); if (!res.ok) setMsg(d.error || "Upload failed"); else r.refresh(); } catch { setMsg("Network error"); }
    setBusy(false);
  }
  async function del(id: number) { await call(`/api/v1/mods/${slug}/gallery?id=${id}`, "DELETE"); r.refresh(); }
  return (<div className="panel p-5"><p className="mb-3 text-sm text-muted">Screenshots (up to 8). Images are checked, resized and converted to WebP.</p>
    {images.length ? <ul className="mb-4 flex flex-wrap gap-3">{images.map((g) => <li key={g.id} className="relative"><img src={g.url} alt="" className="h-20 w-36 rounded-md border border-line object-cover" /><button type="button" onClick={() => del(g.id)} className="absolute right-1 top-1 rounded bg-black/70 px-1.5 text-xs text-white" aria-label="Remove image">x</button></li>)}</ul> : null}
    <label htmlFor="gal" className={lab}>Add an image</label><input id="gal" type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={busy} onChange={(e) => { add(e.target.files?.[0]); e.target.value = ""; }} className="text-sm text-muted file:mr-3 file:rounded-md file:border file:border-line2 file:bg-s2 file:px-3 file:py-1.5 file:text-ink" />
    <p role="alert" className={msg ? "mt-2 text-sm text-red-300" : "sr-only"}>{msg}</p></div>);
}

export function DepsManager({ slug, deps }: { slug: string; deps: { slug: string; name: string; kind: string }[] }) {
  const r = useRouter(); const [msg, setMsg] = useState("");
  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const dep = f.dep.trim().replace(/^.*\/mods\//, "").replace(/[/?#].*$/, "");
    const res = await call(`/api/v1/mods/${slug}/dependencies`, "POST", { dep, kind: f.kind }); setMsg(res.ok ? "" : res.data.error || "Failed"); if (res.ok) { r.refresh(); (e.target as HTMLFormElement).reset(); }
  }
  async function del(d: string) { await call(`/api/v1/mods/${slug}/dependencies?dep=${encodeURIComponent(d)}`, "DELETE"); r.refresh(); }
  return (<div className="panel p-5"><p className="mb-3 text-sm text-muted">Mods that players need (required) or that work well with this one (optional). Same game only.</p>
    {deps.length ? <ul className="mb-4 divide-y divide-line text-sm">{deps.map((d) => <li key={d.slug} className="flex items-center justify-between py-2"><span>{d.name} <span className="chip !py-0">{d.kind}</span></span><button type="button" className="text-red-300 underline" onClick={() => del(d.slug)}>Remove</button></li>)}</ul> : null}
    <form onSubmit={add} className="flex flex-wrap items-end gap-3"><div className="min-w-[14rem] flex-1"><label htmlFor="dep" className={lab}>Mod slug or page URL</label><input id="dep" name="dep" required className="input" placeholder="example-library" /></div>
      <div><label htmlFor="kind" className={lab}>Type</label><select id="kind" name="kind" className="input"><option value="required">Required</option><option value="optional">Optional</option></select></div><button className="btn">Add</button></form>
    <p role="alert" className={msg ? "mt-2 text-sm text-red-300" : "sr-only"}>{msg}</p></div>);
}
