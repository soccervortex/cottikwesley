import Link from "next/link";
import ModCard from "@/components/ModCard";
import GameCard from "@/components/GameCard";
import Art from "@/components/Art";
import { Arrow, Search } from "@/components/Icons";
import { db } from "@/lib/store";
import { CATEGORIES } from "@/lib/types";
import { GAME_LIST } from "@/lib/data";
import { fmt } from "@/lib/ui";
export const dynamic = "force-dynamic";
export default function Home() {
  const ok = db.mods.filter((m) => m.status === "approved");
  const top = [...ok].sort((a, b) => b.downloads - a.downloads).slice(0, 8);
  const fresh = [...ok].sort((a, b) => (b.updated ?? "").localeCompare(a.updated ?? "")).slice(0, 4);
  const total = ok.reduce((a, m) => a + m.downloads, 0);
  return (<div>
    <section className="relative overflow-hidden border-b border-line">
      <div aria-hidden className="absolute inset-0 opacity-50 [mask-image:linear-gradient(to_right,transparent,black_70%)]"><Art seed="hero" hue={235} /></div>
      <div className="wrap relative py-16 sm:py-24"><p className="eyebrow">Mods for the games you play</p>
        <h1 className="mt-3 max-w-2xl text-4xl leading-[1.05] sm:text-6xl">Make every game your own.</h1>
        <p className="mt-4 max-w-lg text-lg text-muted">Browse {ok.length} scanned mods across {GAME_LIST.length} games. Download in one click, update in another.</p>
        <form action="/mods" role="search" className="mt-8 flex max-w-xl gap-2"><label htmlFor="hero-q" className="sr-only">Search mods</label>
          <div className="relative flex-1"><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-dim"><Search /></span><input id="hero-q" name="q" placeholder="Search mods" className="input !h-11 !pl-9" /></div><button className="btn !h-11 !px-5">Search</button></form>
        <dl className="mt-10 flex gap-8 text-sm"><div><dt className="text-muted">Mods</dt><dd className="text-xl font-semibold text-ink tnum">{ok.length}</dd></div><div><dt className="text-muted">Downloads</dt><dd className="text-xl font-semibold text-ink tnum">{fmt(total)}</dd></div><div><dt className="text-muted">Games</dt><dd className="text-xl font-semibold text-ink tnum">{GAME_LIST.length}</dd></div></dl></div></section>
    <div className="wrap space-y-14 py-12 sm:space-y-16 sm:py-16">
      <section aria-labelledby="g"><div className="mb-5 flex items-end justify-between"><h2 id="g" className="h2">Games</h2><Link href="/games" className="flex items-center gap-1 text-sm text-accent2 hover:underline">All games <Arrow c="h-4 w-4" /></Link></div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{GAME_LIST.slice(0, 3).map((g) => <GameCard key={g.slug} g={g} />)}</div></section>
      <section aria-labelledby="c"><h2 id="c" className="h2 mb-5">Categories</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{CATEGORIES.map((c) => <Link key={c} href={`/mods?category=${c}`} className="card flex h-16 items-center justify-between px-4 text-sm font-medium text-ink">{c}<Arrow c="h-4 w-4 text-dim" /></Link>)}</div></section>
      <section aria-labelledby="p"><div className="mb-5 flex items-end justify-between"><h2 id="p" className="h2">Popular right now</h2><Link href="/mods?sort=popular" className="flex items-center gap-1 text-sm text-accent2 hover:underline">View all <Arrow c="h-4 w-4" /></Link></div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{top.map((m) => <ModCard key={m.id} m={m} />)}</div></section>
      <section aria-labelledby="n"><div className="mb-5 flex items-end justify-between"><h2 id="n" className="h2">Recently updated</h2><Link href="/mods?sort=new" className="flex items-center gap-1 text-sm text-accent2 hover:underline">View all <Arrow c="h-4 w-4" /></Link></div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{fresh.map((m) => <ModCard key={m.id} m={m} />)}</div></section>
      <section className="panel flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center sm:p-8"><div><h2 className="h2">Made a mod?</h2><p className="mt-1 text-muted">Upload it in three steps. We scan it, a moderator checks it, then it goes live.</p></div><Link href="/upload" className="btn">Upload a mod</Link></section>
    </div></div>);
}
