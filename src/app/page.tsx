import Link from "next/link";
import ModCard from "@/components/ModCard";
import Premium from "@/components/Premium";
import { db } from "@/lib/store";
import { CATEGORIES } from "@/lib/types";
import { GAMES } from "@/lib/ui";
export const dynamic = "force-dynamic";
export default function Home() {
  const ok = db.mods.filter((m) => m.status === "approved");
  const top = [...ok].sort((a, b) => b.downloads - a.downloads).slice(0, 6);
  return (<div className="space-y-16">
    <section className="relative overflow-hidden rounded-3xl border border-line bg-panel px-6 py-14 shadow-soft sm:px-12 sm:py-20">
      <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-96 w-96 rounded-full bg-accent/20 blur-3xl" />
      <p className="text-sm font-semibold uppercase tracking-widest text-accent">The mod hub for your games</p>
      <h1 className="mt-3 max-w-3xl font-display text-4xl font-extrabold leading-[1.05] text-white sm:text-6xl">Find the mods that make your game yours.</h1>
      <form action="/mods" role="search" className="relative mt-8 flex max-w-2xl gap-2"><label htmlFor="hero-q" className="sr-only">Search mods</label>
        <input id="hero-q" name="q" placeholder="Search mods, creators or games…" className="input !rounded-xl !py-4 !text-base" /><button className="btn !px-6">Search</button></form>
      <div className="relative mt-6 flex flex-wrap items-center gap-2"><span className="mr-1 text-sm text-muted">Games</span>{GAMES.map((g) => <Link key={g} href={`/mods?game=${g}`} className="chip">{g}</Link>)}</div>
    </section>
    <section aria-labelledby="cats"><h2 id="cats" className="mb-4 font-display text-2xl font-bold text-white">Popular categories</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{CATEGORIES.map((c, i) => <Link key={c} href={`/mods?category=${c}`} className="card flex h-24 items-end p-4 font-display text-lg font-bold text-white" style={{ background: `linear-gradient(160deg, hsl(${i * 55 + 80} 45% 20%), #13161b)` }}>{c}</Link>)}</div></section>
    <section aria-labelledby="pop"><div className="mb-4 flex items-end justify-between"><h2 id="pop" className="font-display text-2xl font-bold text-white">Popular right now</h2><Link href="/mods" className="text-sm font-semibold text-accent hover:underline">View all</Link></div>
      {top.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{top.map((m) => <ModCard key={m.id} m={m} />)}</div> : <p className="rounded-2xl border border-dashed border-line p-10 text-center text-muted">No mods yet. Be the first to upload one.</p>}</section>
    <Premium /></div>);
}
