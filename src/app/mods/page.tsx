import type { Metadata } from "next";
import { Suspense } from "react";
import Filters from "@/components/Filters";
import ModCard from "@/components/ModCard";
import { Empty, Pager } from "@/components/Bits";
import { listGames, searchMods } from "@/lib/queries";
export const dynamic = "force-dynamic";
type SP = Record<string, string | undefined>;
export function generateMetadata({ searchParams }: { searchParams: SP }): Metadata {
  return { title: searchParams.q ? `Search: ${searchParams.q}` : "Browse mods", description: "Search mods by game, category, loader and game version.", robots: Object.keys(searchParams).length ? { index: false, follow: true } : undefined };
}
const PER = 24;
export default async function Mods({ searchParams: sp }: { searchParams: SP }) {
  const page = Math.max(1, Number(sp.page) || 1), games = await listGames();
  const { total, rows } = await searchMods({ q: sp.q, game: sp.game, category: sp.category, loader: sp.loader, version: sp.version, tag: sp.tag, sort: sp.sort, page, per: PER });
  const pages = Math.max(1, Math.ceil(total / PER));
  return (<div className="wrap py-10"><h1 className="text-3xl">{sp.q ? <>Results for “{sp.q}”</> : "Browse mods"}</h1><p className="mt-1 text-muted tnum" role="status">{total} {total === 1 ? "mod" : "mods"} found</p>
    <div className="mt-6 grid gap-6 lg:grid-cols-[260px_1fr]"><aside className="lg:sticky lg:top-20 lg:self-start"><Suspense fallback={<div className="panel h-64" />}><Filters games={games} /></Suspense></aside>
      <section aria-label="Results">{rows.length ? <><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{rows.map((m) => <ModCard key={m.id} m={m} />)}</div><Pager page={page} pages={pages} base="/mods" params={{ ...sp, page: undefined }} /></> : <Empty title="No mods match" text="Try removing a filter or searching for something broader." href="/mods" cta="Clear filters" />}</section></div></div>);
}
