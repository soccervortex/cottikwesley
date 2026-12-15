import GameCard from "@/components/GameCard";
import { GAME_LIST } from "@/lib/data";
export const dynamic = "force-dynamic";
export const metadata = { title: "Games | ModPlatform" };
export default function Games() {
  return (<div className="wrap py-10"><p className="eyebrow">Games</p><h1 className="mt-2 text-3xl sm:text-4xl">Pick a game, find its mods</h1>
    <p className="mt-3 max-w-xl text-muted">Every game has its own versions, loaders and categories. Start with the one you play.</p>
    <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{GAME_LIST.map((g) => <GameCard key={g.slug} g={g} />)}</div></div>);
}
