import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import SafeImage from "@/components/SafeImage";
import ModCard from "@/components/ModCard";
import { Empty } from "@/components/Bits";
import { gameBySlug, searchMods } from "@/lib/queries";
import { fmt } from "@/lib/ui";
import { CATEGORIES } from "@/lib/types";
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: { game: string } }): Promise<Metadata> {
  const g = await gameBySlug(params.game);
  return g ? { title: `${g.name} mods`, description: `${g.tagline} Browse ${g.mods} mods for ${g.name}.`, openGraph: { title: `${g.name} mods` } } : { title: "Game not found" };
}
export default async function Game({ params }: { params: { game: string } }) {
  const g = await gameBySlug(params.game); if (!g) notFound();
  const top = (await searchMods({ game: g.slug, sort: "downloads", per: 8 })).rows, fresh = (await searchMods({ game: g.slug, sort: "newest", per: 4 })).rows;
  return (<div><div className="relative h-56 overflow-hidden border-b border-line sm:h-72"><SafeImage src={g.banner} fallbackName={g.name} hue={g.hue} alt="" fill priority sizes="100vw" className={g.banner?.endsWith("?logo") ? "object-contain p-10" : "object-cover"} /><div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/40 to-transparent" />{g.credit === "RAWG" ? <a href="https://rawg.io" rel="noreferrer" target="_blank" className="absolute right-3 top-3 z-10 text-xs text-white/70 underline">Image: RAWG</a> : null}
    <div className="wrap absolute inset-x-0 bottom-0 pb-6"><SafeImage src={g.icon} fallbackName={g.name} hue={g.hue} alt="" width={64} height={64} className="mb-3 h-16 w-16 rounded-xl border border-line object-cover" /><p className="eyebrow">{g.genre}</p><h1 className="mt-1 text-4xl sm:text-5xl" style={{ letterSpacing: "-0.04em" }}>{g.name}</h1><p className="mt-2 max-w-xl text-soft">{g.tagline}</p></div></div>
    <div className="wrap py-8"><dl className="flex flex-wrap gap-x-10 gap-y-3 text-sm"><div><dt className="text-muted">Mods</dt><dd className="text-xl font-semibold text-ink tnum">{g.mods}</dd></div><div><dt className="text-muted">Downloads</dt><dd className="text-xl font-semibold text-ink tnum">{fmt(g.downloads)}</dd></div><div><dt className="text-muted">Loaders</dt><dd className="text-xl font-semibold text-ink">{g.loaders.join(", ")}</dd></div><div><dt className="text-muted">Latest version</dt><dd className="text-xl font-semibold text-ink tnum">{g.versions[0]}</dd></div></dl>
      <p className="mt-4 text-xs text-dim">{g.credit} <a className="underline" href={g.official_url} target="_blank" rel="noopener noreferrer">Official site</a></p><div className="mt-6 flex flex-wrap gap-2" aria-label="Categories">{CATEGORIES.map((c) => <Link key={c} className="chip" href={`/mods?game=${g.slug}&category=${c}`}>{c}</Link>)}{g.loaders.map((l) => <Link key={l} className="chip" href={`/mods?game=${g.slug}&loader=${l}`}>{l}</Link>)}</div>
      <div className="mb-5 mt-10 flex items-end justify-between"><h2 className="h2">Most downloaded</h2><Link href={`/mods?game=${g.slug}`} className="text-sm text-accent2 hover:underline">Browse all</Link></div>
      {top.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{top.map((m) => <ModCard key={m.id} m={m} />)}</div> : <Empty title={`No ${g.name} mods yet`} text="Be the first to publish one." href="/upload" cta="Upload a mod" />}
      {fresh.length ? <><h2 className="h2 mb-5 mt-12">New releases</h2><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{fresh.map((m) => <ModCard key={m.id} m={m} />)}</div></> : null}</div></div>);
}
