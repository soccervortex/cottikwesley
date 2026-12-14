import Link from "next/link";
import { Mod } from "@/lib/types";
import { fmt, gradient, rating } from "@/lib/ui";
export default function ModCard({ m }: { m: Mod }) {
  return (<article className="card group relative overflow-hidden">
    <Link href={`/mods/${m.slug}`} className="block" aria-label={m.name}>
      <div className="relative aspect-[16/9] overflow-hidden" style={{ background: gradient(m) }}>
        <span className="absolute left-3 top-3 rounded-full bg-black/50 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur">{m.category}</span>
        <span className="absolute bottom-2 right-3 font-display text-6xl font-extrabold text-white/15 transition group-hover:scale-110">{m.name[0]}</span>
      </div>
      <div className="p-4 pb-2">
        <h3 className="truncate font-display text-lg font-bold text-white">{m.name}</h3>
        <p className="text-xs text-muted">by {m.author} · {m.game}</p>
        <p className="mt-2 line-clamp-2 text-sm text-slate-400">{m.summary}</p>
      </div>
    </Link>
    <div className="flex items-center justify-between gap-2 px-4 pb-4 pt-2">
      <p className="text-xs text-muted"><span aria-label="rating" className="text-accent">★ {rating(m).toFixed(1)}</span> · {fmt(m.downloads)} downloads</p>
      <a href={`/api/v1/download?slug=${m.slug}`} className="btn !px-3 !py-1.5 !text-xs" aria-label={`Download ${m.name}`}>Download</a>
    </div></article>);
}
