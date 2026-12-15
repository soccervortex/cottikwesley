import Link from "next/link";
import { Mod } from "@/lib/types";
import { fmt, hueOf } from "@/lib/ui";
import { extras } from "@/lib/data";
import Art from "./Art";
import { Download, Star } from "./Icons";
export default function ModCard({ m }: { m: Mod }) {
  const x = extras(m);
  return (<article className="card group relative flex flex-col overflow-hidden">
    <Link href={`/mods/${m.slug}`} className="flex flex-1 flex-col" aria-label={m.name}>
      <div className="aspect-[16/9] overflow-hidden border-b border-line"><div className="h-full w-full transition duration-500 group-hover:scale-[1.03]"><Art seed={m.slug} hue={hueOf(m)} /></div></div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2"><h3 className="truncate text-[15px]">{m.name}</h3><span className="chip shrink-0 !py-0.5">{m.category}</span></div>
        <p className="mt-0.5 text-xs text-muted">by {m.author} · {m.game}</p>
        <p className="mt-2 line-clamp-2 text-sm text-muted">{m.summary}</p>
        <div className="mt-auto flex items-center gap-4 pt-4 text-xs text-muted tnum"><span className="flex items-center gap-1"><Download c="h-3.5 w-3.5" />{fmt(m.downloads)}</span><span className="flex items-center gap-1"><Star c="h-3.5 w-3.5" />{x.rating.toFixed(1)}</span><span className="ml-auto">{x.loader}</span></div>
      </div></Link></article>);
}
