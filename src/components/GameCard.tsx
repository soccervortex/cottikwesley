import Link from "next/link";
import Art from "./Art";
import { Game } from "@/lib/data";
import { db } from "@/lib/store";
import { fmt } from "@/lib/ui";
export function gameStats(g: Game) { const l = db.mods.filter((m) => m.status === "approved" && m.game === g.name); return { count: l.length, dl: l.reduce((a, m) => a + m.downloads, 0) }; }
export default function GameCard({ g }: { g: Game }) {
  const s = gameStats(g);
  return (<Link href={`/games/${g.slug}`} className="card group relative block overflow-hidden">
    <div className="relative aspect-[16/8] overflow-hidden"><div className="h-full w-full transition duration-500 group-hover:scale-[1.03]"><Art seed={g.slug + "banner"} hue={g.hue} /></div>
      <div className="absolute inset-0 bg-gradient-to-t from-s1 via-transparent to-transparent" />
      <span className="chip absolute left-3 top-3 !bg-bg/70 backdrop-blur">{g.genre}</span></div>
    <div className="p-4"><h3 className="text-lg">{g.name}</h3><p className="mt-1 line-clamp-1 text-sm text-muted">{g.tagline}</p>
      <p className="mt-3 text-xs text-muted tnum">{s.count} mods · {fmt(s.dl)} downloads</p></div></Link>);
}
