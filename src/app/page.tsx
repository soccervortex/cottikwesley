import Link from "next/link";
import GameCard from "@/components/GameCard";
import Thumb from "@/components/Thumb";
import ModCard from "@/components/ModCard";
import { Avatar } from "@/components/Bits";
import { Arrow } from "@/components/Icons";
import { creators, listGames, searchMods, siteStats } from "@/lib/queries";
import { fmt } from "@/lib/ui";
import { STATS_MIN } from "@/lib/site";
export const dynamic = "force-dynamic";
export default async function Home() {
  const [s, games, tr, fr, top] = await Promise.all([siteStats(), listGames(), searchMods({ sort: "trending", per: 8 }), searchMods({ sort: "updated", per: 4 }), creators(4)]), trending = tr.rows, fresh = fr.rows;
  const shown = ([["Mods", s.mods, STATS_MIN.mods], ["Downloads", s.downloads, STATS_MIN.downloads], ["Creators", s.creators, STATS_MIN.creators]] as [string, number, number][]).filter(([, v, min]) => v >= min).map(([k, v]) => [k, v]);
  return (<div className="wrap">
    <section className="grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-[1.1fr_1fr]"><div><p className="eyebrow">Mods for the games you love</p>
      <h1 className="mt-3 max-w-3xl text-4xl sm:text-6xl" style={{ letterSpacing: "-0.04em" }}>Find the mod. Install it. Keep playing.</h1>
      <p className="mt-5 max-w-xl text-lg text-muted">Uploaded files are checked before they go live, search understands your game version and loader, and creators keep at least 70% of what Plus earns.</p>
      <div className="mt-8 flex flex-wrap gap-3"><Link href="/mods" className="btn">Browse mods <Arrow c="h-4 w-4" /></Link><Link href="/upload" className="btn-ghost">Publish a mod</Link></div>
      {shown.length ? <dl className="mt-10 flex flex-wrap gap-x-10 gap-y-3 text-sm">{shown.map(([k, v]) => <div key={k as string}><dt className="text-muted">{k}</dt><dd className="text-2xl font-semibold text-ink tnum">{fmt(v as number)}</dd></div>)}</dl> : <p className="mt-10 text-sm text-muted">New platform, built with its first creators. <Link href="/early-creators" className="text-accent2 underline">Join the Early Creator Program</Link>.</p>}</div>
      <div className="hidden grid-cols-2 gap-3 lg:grid" aria-hidden>{trending.slice(0, 4).map((m, i) => <Link key={m.id} tabIndex={-1} href={`/mods/${m.slug}`} className={`relative block aspect-[16/10] overflow-hidden rounded-xl border border-line ${i % 2 ? "translate-y-6" : ""}`}><Thumb m={m} sizes="25vw" /></Link>)}</div></section>
    <section aria-labelledby="g" className="py-10"><div className="mb-5 flex items-end justify-between"><h2 id="g" className="h2">Games</h2><Link href="/games" className="text-sm text-accent2 hover:underline">All games</Link></div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{games.slice(0, 3).map((g) => <GameCard key={g.slug} g={g} />)}</div></section>
    <section aria-labelledby="ec" className="py-10"><div className="panel flex flex-col items-start justify-between gap-5 p-8 sm:flex-row sm:items-center"><div><p className="eyebrow">Early Creator Program</p><h2 id="ec" className="h2 mt-1">Be one of the first modders here.</h2><p className="mt-1 max-w-xl text-muted">Independent modders get a founder badge, a claimed profile and priority review. Only original work, no re-uploads of other people's mods.</p></div><Link href="/early-creators" className="btn shrink-0">Apply as a creator</Link></div></section>
    {trending.length ? <section aria-labelledby="t" className="py-10"><div className="mb-5 flex items-end justify-between"><h2 id="t" className="h2">Trending this month</h2><Link href="/mods?sort=trending" className="text-sm text-accent2 hover:underline">See more</Link></div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{trending.map((m) => <ModCard key={m.id} m={m} />)}</div></section> : null}
    {fresh.length ? <section aria-labelledby="f" className="py-10"><div className="mb-5 flex items-end justify-between"><h2 id="f" className="h2">Recently updated</h2><Link href="/mods?sort=updated" className="text-sm text-accent2 hover:underline">See more</Link></div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{fresh.map((m) => <ModCard key={m.id} m={m} />)}</div></section> : null}
    {top.length ? <section aria-labelledby="c" className="py-10"><div className="mb-5 flex items-end justify-between"><h2 id="c" className="h2">Top creators</h2><Link href="/creators" className="text-sm text-accent2 hover:underline">All creators</Link></div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{top.map((c) => <Link key={c.id} href={`/creators/${c.username}`} className="card flex items-center gap-3 p-4"><Avatar name={c.username} hue={c.hue} src={c.avatar_url} /><div className="min-w-0"><p className="truncate font-medium text-ink">{c.username}</p><p className="text-xs text-muted tnum">{c.mods} mods · {fmt(c.downloads)} downloads</p></div></Link>)}</div></section> : null}
    <section className="py-10"><div className="panel flex flex-col items-start justify-between gap-5 p-8 sm:flex-row sm:items-center"><div><h2 className="h2">Make mods? Get paid fairly.</h2><p className="mt-1 max-w-xl text-muted">Plus revenue is split by downloads, with a published 70% to 75% creator share and clear monthly statements.</p></div><Link href="/premium" className="btn shrink-0">How payouts work</Link></div></section></div>);
}
