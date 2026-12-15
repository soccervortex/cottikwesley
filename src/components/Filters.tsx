"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { SORTS } from "@/lib/sorts";
type G = { slug: string; name: string; loaders: string[]; versions: string[] };
const CATS = ["Gameplay", "Graphics", "Audio", "Utility", "Content", "Library"];
export default function Filters({ games }: { games: G[] }) {
  const r = useRouter(), sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? ""), [open, setOpen] = useState(false);
  const game = sp.get("game") ?? "", g = games.find((x) => x.slug === game);
  const set = (k: string, v: string) => { const n = new URLSearchParams(sp.toString()); if (v) n.set(k, v); else n.delete(k); if (k === "game") { n.delete("loader"); n.delete("version"); } n.delete("page"); r.push(`/mods?${n}`); };
  const vers = [...new Set((g ? [g] : games).flatMap((x) => x.versions))];
  const lab = "mb-1.5 block text-xs font-medium uppercase tracking-[.08em] text-muted";
  const active = ["q", "game", "category", "loader", "version", "tag"].filter((k) => sp.get(k)).length;
  return (<div className="panel"><button type="button" aria-expanded={open} aria-controls="filter-form" onClick={() => setOpen(!open)} className="flex w-full items-center justify-between p-4 text-sm font-medium text-ink lg:hidden">Filters{active ? ` (${active})` : ""}<span aria-hidden>{open ? "-" : "+"}</span></button>
    <form id="filter-form" role="search" onSubmit={(e) => { e.preventDefault(); set("q", q.trim()); }} className={`space-y-4 p-4 pt-0 lg:block lg:pt-4 ${open ? "block" : "hidden"}`}>
      <div><label htmlFor="fq" className={lab}>Search</label><input id="fq" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, creator..." className="input" /></div>
      <div><label htmlFor="fgame" className={lab}>Game</label><select id="fgame" className="input" value={game} onChange={(e) => set("game", e.target.value)}><option value="">All games</option>{games.map((x) => <option key={x.slug} value={x.slug}>{x.name}</option>)}</select></div>
      <div><label htmlFor="fcat" className={lab}>Category</label><select id="fcat" className="input" value={sp.get("category") ?? ""} onChange={(e) => set("category", e.target.value)}><option value="">All categories</option>{CATS.map((c) => <option key={c}>{c}</option>)}</select></div>
      <div><label htmlFor="floader" className={lab}>Loader</label><select id="floader" className="input" value={sp.get("loader") ?? ""} onChange={(e) => set("loader", e.target.value)}><option value="">Any loader</option>{[...new Set((g ? [g] : games).flatMap((x) => x.loaders))].map((l) => <option key={l}>{l}</option>)}</select></div>
      {vers.length > 1 ? <div><label htmlFor="fver" className={lab}>Game version</label><select id="fver" className="input" value={sp.get("version") ?? ""} onChange={(e) => set("version", e.target.value)}><option value="">Any version</option>{vers.map((l) => <option key={l}>{l}</option>)}</select></div> : null}
      {sp.get("tag") ? <p className="text-sm text-muted">Tag: <span className="chip">{sp.get("tag")}</span> <button type="button" className="underline" onClick={() => set("tag", "")}>remove</button></p> : null}
      <div><label htmlFor="fsort" className={lab}>Sort by</label><select id="fsort" className="input" value={sp.get("sort") ?? ""} onChange={(e) => set("sort", e.target.value)}><option value="">Default</option>{SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
      <div className="flex gap-2"><button className="btn flex-1">Search</button>{active ? <button type="button" className="btn-ghost" onClick={() => { setQ(""); r.push("/mods"); }}>Clear</button> : null}</div></form></div>);
}
