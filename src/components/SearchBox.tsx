"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search } from "./Icons";
type R = { slug: string; name: string; game: string; category: string };
export default function SearchBox() {
  const r = useRef<HTMLInputElement>(null), router = useRouter();
  const [q, setQ] = useState(""); const [res, setRes] = useState<R[]>([]); const [open, setOpen] = useState(false);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { const t = e.target as HTMLElement; if ((e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(t.tagName)) || (e.key === "k" && (e.metaKey || e.ctrlKey))) { e.preventDefault(); r.current?.focus(); } };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  }, []);
  useEffect(() => {
    if (q.trim().length < 2) { setRes([]); return; }
    const c = new AbortController(), t = setTimeout(() => fetch(`/api/v1/search?q=${encodeURIComponent(q)}&limit=6`, { signal: c.signal }).then((x) => x.json()).then((d) => setRes(d.results ?? [])).catch(() => {}), 180);
    return () => { clearTimeout(t); c.abort(); };
  }, [q]);
  return (<form role="search" action="/mods" onSubmit={(e) => { e.preventDefault(); setOpen(false); router.push(`/mods?q=${encodeURIComponent(q.trim())}`); }} className="relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
    <label htmlFor="gsearch" className="sr-only">Search mods</label>
    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-dim"><Search c="h-4 w-4" /></span>
    <input id="gsearch" ref={r} name="q" value={q} autoComplete="off" onFocus={() => setOpen(true)} onChange={(e) => { setQ(e.target.value); setOpen(true); }} placeholder="Search mods" className="input !pl-9 pr-9" />
    <kbd className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded border border-line2 px-1.5 text-[11px] text-dim sm:block">/</kbd>
    {open && q.trim().length >= 2 ? <ul className="absolute left-0 right-0 top-11 z-50 overflow-hidden rounded-lg border border-line2 bg-s2 shadow-2xl">
      {res.map((m) => <li key={m.slug}><Link href={`/mods/${m.slug}`} onClick={() => setOpen(false)} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm hover:bg-s3"><span className="truncate text-ink">{m.name}</span><span className="shrink-0 text-xs text-muted">{m.game}</span></Link></li>)}
      <li><Link href={`/mods?q=${encodeURIComponent(q.trim())}`} onClick={() => setOpen(false)} className="block border-t border-line px-3 py-2.5 text-sm text-accent2 hover:bg-s3">{res.length ? "See all results" : "No quick matches. Search anyway"}</Link></li></ul> : null}</form>);
}
