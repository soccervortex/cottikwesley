"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { Filter } from "./Icons";
type Opt = { game: string; q: string; category: string; version: string; loader: string; sort: string };
export default function Filters({ v, games, cats, versions, loaders }: { v: Opt; games: string[]; cats: string[]; versions: string[]; loaders: string[] }) {
  const f = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const n = [v.game, v.category, v.version, v.loader].filter(Boolean).length;
  const go = () => f.current?.requestSubmit();
  const radio = (name: keyof Opt, items: string[], title: string) => (<fieldset><legend className="eyebrow mb-2">{title}</legend><div className="space-y-0.5">
    {["", ...items].map((i) => <label key={i} className="flex min-h-9 cursor-pointer items-center gap-2.5 rounded-md px-2 text-sm text-soft hover:bg-s2 has-[:checked]:text-ink"><input type="radio" name={name} value={i} defaultChecked={v[name] === i || (!v[name] && !i)} onChange={go} className="h-3.5 w-3.5 accent-[#6d78e0]" />{i || "Any"}</label>)}</div></fieldset>);
  return (<div><button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="btn-ghost w-full lg:hidden"><Filter /> Filters{n > 0 && <span className="rounded-full bg-accent px-1.5 text-xs text-white">{n}</span>}</button>
  <form ref={f} action="/mods" aria-label="Filters" className={`space-y-6 pt-4 lg:block lg:pt-0 ${open ? "block" : "hidden"}`}>
    <div className="lg:hidden"><label htmlFor="mq" className="sr-only">Search</label><input id="mq" name="q" defaultValue={v.q} placeholder="Search within results" className="input" /></div>
    <input type="hidden" name="sort" value={v.sort} />
    {radio("game", games, "Game")}{radio("category", cats, "Category")}{radio("version", versions, "Game version")}{radio("loader", loaders, "Loader")}
    <div className="flex gap-2"><button className="btn flex-1 lg:hidden"><Filter /> Apply</button><Link href="/mods" className="btn-ghost flex-1">Reset</Link></div></form></div>);
}
