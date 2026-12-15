import Link from "next/link";
import { notFound } from "next/navigation";
import Art from "@/components/Art";
import ModCard from "@/components/ModCard";
import { gameBy } from "@/lib/data";
import { gameStats } from "@/components/GameCard";
import { db } from "@/lib/store";
import { CATEGORIES } from "@/lib/types";
import { fmt } from "@/lib/ui";
export const dynamic = "force-dynamic";
export default function GamePage({ params }: { params: { game: string } }) {
  const g = gameBy(params.game); if (!g) notFound();
  const s = gameStats(g);
  const list = db.mods.filter((m) => m.status === "approved" && m.game === g.name);
  const pop = [...list].sort((a, b) => b.downloads - a.downloads).slice(0, 4);
  const fresh = [...list].sort((a, b) => (b.updated ?? "").localeCompare(a.updated ?? "")).slice(0, 4);
  return (<div>
    <section className="relative isolate overflow-hidden border-b border-line"><div className="absolute inset-0 -z-10"><Art seed={g.slug + "hero"} hue={g.hue} /><div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/40 to-transparent" /></div>
      <div className="wrap pb-10 pt-24 sm:pt-32"><nav aria-label="Breadcrumb" className="text-sm text-soft"><Link href="/games" className="hover:text-ink">Games</Link> / {g.name}</nav>
        <p className="eyebrow mt-4 !text-soft">{g.genre}</p><h1 className="mt-2 text-4xl sm:text-6xl">{g.name}</h1><p className="mt-3 max-w-xl text-lg text-soft">{g.tagline}</p>
        <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-3 text-sm"><span><b className="text-ink tnum">{s.count}</b> mods</span><span><b className="text-ink tnum">{fmt(s.dl)}</b> downloads</span><span>Versions {g.versions.join(", ")}</span>
          <Link href={`/mods?game=${g.name}`} className="btn ml-auto">Browse all {g.name} mods</Link></div></div></section>
    <div className="wrap space-y-14 py-12">
      <section aria-labelledby="c"><h2 id="c" className="h2 mb-5">Categories</h2><div className="flex flex-wrap gap-2">{CATEGORIES.map((c) => { const n = list.filter((m) => m.category === c).length; return <Link key={c} href={`/mods?game=${g.name}&category=${c}`} className="chip !px-4 !py-2 !text-sm">{c} <span className="ml-2 text-dim tnum">{n}</span></Link>; })}</div>
        <p className="mt-4 text-sm text-muted">Loaders: {g.loaders.join(", ")}</p></section>
      <section aria-labelledby="p"><h2 id="p" className="h2 mb-5">Popular mods</h2>{pop.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{pop.map((m) => <ModCard key={m.id} m={m} />)}</div> : <p className="text-muted">No mods yet.</p>}</section>
      <section aria-labelledby="n"><h2 id="n" className="h2 mb-5">New and updated</h2>{fresh.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{fresh.map((m) => <ModCard key={m.id} m={m} />)}</div> : <p className="text-muted">No mods yet.</p>}</section></div></div>);
}
