"use client";
import { useEffect, useRef } from "react";
export default function SearchBox() {
  const r = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if ((e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(t.tagName)) || (e.key === "k" && (e.metaKey || e.ctrlKey))) { e.preventDefault(); r.current?.focus(); }
    };
    addEventListener("keydown", h); return () => removeEventListener("keydown", h);
  }, []);
  return (<form action="/mods" role="search" className="group relative order-last basis-full md:order-none md:basis-0 md:flex-1">
    <div aria-hidden className="absolute -inset-0.5 rounded-full bg-gradient-to-r from-accent/0 via-accent/60 to-cyan-400/0 opacity-0 blur-md transition group-focus-within:opacity-70" />
    <label htmlFor="nav-q" className="sr-only">Search mods</label>
    <input ref={r} id="nav-q" name="q" type="search" placeholder="Search thousands of mods…" className="input relative !rounded-full !bg-[#10121a] !py-2.5 !pl-5 !pr-16 !text-sm" />
    <kbd className="pointer-events-none absolute right-4 top-1/2 hidden -translate-y-1/2 rounded-md border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[11px] text-slate-400 sm:block">/</kbd>
  </form>);
}
