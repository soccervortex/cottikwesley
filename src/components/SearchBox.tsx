"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Search } from "./Icons";
type R = { slug: string; name: string; game: string; category: string };
export default function SearchBox() {
  const r = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState(""); const [res, setRes] = useState<R[]>([]); const [open, setOpen] = useState(false);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if ((e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(t.tagName)) || (e.key === "k" && (e.metaKey || e.ctrlKey))) { e.preventDefault(); r.current?.focus(); }
      if (e.key === "Escape") setOpen(false);
    };
    addEventListener("keydown", h); return () => removeEventListener("keydown", h);
  }, []);
  useEffect(() => {
    if (q.trim().length < 2) { setRes([]); return; }
    const c = new AbortController();
    const t = setTimeout(() => fetch("/api/v1/search?q=" + encodeURIComponent(q), { signal: c.signal }).then((x) => x.json()).then((d) => setRes((d.results || []).slice(0, 5))).catch(() => {}), 150);
    return () => { clearTimeout(t); c.abort(); };
  }, [q]);
  return (<form action="/mods" role="search" className="relative w-full" onFocus={() => setOpen(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
    <label htmlFor="nav-q" className="sr-only">Search mods</label>
    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-dim"><Search /></span>
    <input ref={r} id="nav-q" name="q" value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} autoComplete="off" placeholder="Search mods, creators, games" className="input !pl-9 !pr-9" />
    <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-line2 px-1.5 font-mono text-[11px] text-muted sm:block">/</kbd>
    {open && res.length > 0 && <ul className="absolute left-0 right-0 top-11 z-50 overflow-hidden rounded-lg border border-line2 bg-s2 shadow-2xl">
      {res.map((m) => <li key={m.slug}><Link href={`/mods/${m.slug}`} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm hover:bg-s3"><span className="truncate text-ink">{m.name}</span><span className="shrink-0 text-xs text-muted">{m.game}</span></Link></li>)}
      <li><button className="w-full border-t border-line px-3 py-2 text-left text-xs text-accent2 hover:bg-s3">See all results for “{q}”</button></li></ul>}
  </form>);
}
