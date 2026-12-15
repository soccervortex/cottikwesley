import Link from "next/link";
import type { ModRow } from "@/lib/types";
import { fmt } from "@/lib/ui";
import Thumb from "./Thumb";
import { Download, Heart, Star } from "./Icons";
export default function ModCard({ m }: { m: ModRow }) {
  return (<article className="card group relative flex flex-col overflow-hidden">
    <Link href={`/mods/${m.slug}`} className="flex flex-1 flex-col">
      <div className="relative aspect-[16/9] overflow-hidden border-b border-line"><div className="h-full w-full transition duration-500 group-hover:scale-[1.03]"><Thumb m={m} /></div>
        {m.premium ? <span className="absolute left-2 top-2 rounded-md bg-accent px-2 py-0.5 text-[11px] font-semibold text-white">Plus</span> : null}
        {m.is_seed ? <span className="absolute right-2 top-2 rounded-md bg-black/60 px-2 py-0.5 text-[11px] text-soft">Sample</span> : null}</div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2"><h3 className="truncate text-[15px]">{m.name}</h3><span className="chip shrink-0 !py-0.5">{m.category}</span></div>
        <p className="mt-0.5 text-xs text-muted">by {m.author} · {m.game}</p>
        <p className="mt-2 line-clamp-2 text-sm text-muted">{m.summary}</p>
        <div className="mt-auto flex items-center gap-4 pt-4 text-xs text-muted tnum"><span className="flex items-center gap-1" title="Downloads"><Download c="h-3.5 w-3.5" />{fmt(m.downloads)}</span><span className="flex items-center gap-1" title="Followers"><Heart c="h-3.5 w-3.5" />{fmt(m.followers)}</span>{m.rating_count ? <span className="flex items-center gap-1" title="Rating"><Star c="h-3.5 w-3.5" />{m.rating.toFixed(1)}</span> : null}<span className="ml-auto">{m.loaders[0] ?? ""}</span></div>
      </div></Link></article>);
}
