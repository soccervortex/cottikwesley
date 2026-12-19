"use client";
import { useState } from "react";
import { call } from "./api-client";
export default function EarlyCreatorForm({ games, status }: { games: { slug: string; name: string }[]; status: string | null }) {
  const [err, setErr] = useState(""), [done, setDone] = useState(status), [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setErr("");
    const f = new FormData(e.currentTarget);
    const res = await call("/api/v1/early-creators", "POST", { pitch: f.get("pitch"), links: f.get("links"), github: f.get("github"), games: f.getAll("games"), original: f.get("original") === "on" });
    setBusy(false);
    if (!res.ok) return setErr(res.data.error || "Something went wrong");
    setDone("applied");
  }
  if (done) return <p role="status" className="panel p-6 text-sm text-dl2">{done === "accepted" ? "You are an Early Creator. Go publish your first mod." : "Application received. We review applications by hand. Meanwhile you can already upload your first mod."}</p>;
  return (<form onSubmit={submit} className="panel space-y-4 p-6" noValidate>
    <div><label htmlFor="pitch" className="mb-1.5 block text-sm font-medium text-ink">What do you make?</label><textarea id="pitch" name="pitch" required rows={4} maxLength={1000} className="input" /></div>
    <fieldset><legend className="mb-1.5 text-sm font-medium text-ink">Games you mod for</legend><div className="flex flex-wrap gap-3 text-sm">{games.map((g) => <label key={g.slug} className="flex items-center gap-2"><input type="checkbox" name="games" value={g.slug} />{g.name}</label>)}</div></fieldset>
    <div><label htmlFor="github" className="mb-1.5 block text-sm font-medium text-ink">GitHub profile (optional)</label><input id="github" name="github" className="input" placeholder="github.com/you" /></div>
    <div><label htmlFor="links" className="mb-1.5 block text-sm font-medium text-ink">Other links (optional)</label><input id="links" name="links" className="input" maxLength={500} /></div>
    <label className="flex items-start gap-2 text-sm text-soft"><input type="checkbox" name="original" className="mt-1" required />I make this work myself. I will only upload original mods or mods I have permission to share.</label>
    <p role="alert" className={err ? "rounded-md border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300" : "hidden"}>{err}</p>
    <button className="btn w-full" disabled={busy}>{busy ? "Sending..." : "Apply"}</button></form>);
}
