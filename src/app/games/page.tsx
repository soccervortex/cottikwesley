import type { Metadata } from "next";
import GameCard from "@/components/GameCard";
import { listGames } from "@/lib/queries";
export const metadata: Metadata = { title: "Games", description: "Browse mods for every supported game." };
export const dynamic = "force-dynamic";
export default async function Games() {
  return (<div className="wrap py-10"><p className="eyebrow">Games</p><h1 className="mt-1 text-3xl">Pick a game</h1><p className="mt-2 text-muted">Each game has its own loaders, versions and categories.</p>
    <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{(await listGames()).map((g) => <GameCard key={g.slug} g={g} />)}</div></div>);
}
