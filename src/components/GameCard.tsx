import Link from "next/link";
import SafeImage from "./SafeImage";
import type { Game } from "@/lib/types";
import { fmt } from "@/lib/ui";
export default function GameCard({ g }: { g: Game & { mods: number; downloads: number } }) {
  return (<Link href={`/games/${g.slug}`} className="card group relative block overflow-hidden">
    <div className="relative aspect-[16/8] overflow-hidden bg-s2"><SafeImage src={g.banner} fallbackName={g.name} hue={g.hue} alt="" fill sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw" className={`${g.banner?.endsWith("?logo") ? "object-contain p-6" : "object-cover"} transition duration-500 group-hover:scale-[1.03]`} />
      <div className="absolute inset-0 bg-gradient-to-t from-s1 via-transparent to-transparent" /><span className="chip absolute left-3 top-3 !bg-bg/70 backdrop-blur">{g.genre}</span></div>
    <div className="flex items-center gap-3 p-4"><SafeImage src={g.icon} fallbackName={g.name} hue={g.hue} alt="" width={44} height={44} className={`h-11 w-11 shrink-0 rounded-lg ${g.icon?.endsWith("?logo") ? "object-contain" : "object-cover"}`} /><div className="min-w-0"><h3 className="truncate text-lg">{g.name}</h3><p className="text-xs text-muted tnum">{g.mods} mods · {fmt(g.downloads)} downloads</p></div></div></Link>);
}
