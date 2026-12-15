import Link from "next/link";
import { Mod } from "@/lib/types";
const IMGS = ["photo-1542751371-adc38448a05e","photo-1511512578047-dfb367046420","photo-1550745165-9bc0b252726f","photo-1493711662062-fa541adb3fc8","photo-1538481199705-c710c4e965fc","photo-1552820728-8b83bb6b773f"];
import { fmt, gradient, rating } from "@/lib/ui";
export default function ModCard({ m }: { m: Mod }) {
  return (<article className="card group relative overflow-hidden">
    <Link href={`/mods/${m.slug}`} className="block" aria-label={m.name}>
      <div className="relative aspect-[16/9] overflow-hidden" style={{ background: gradient(m) }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`https://images.unsplash.com/${IMGS[m.slug.length % IMGS.length]}?auto=format&fit=crop&w=640&q=70`} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.display = "none")} className="absolute inset-0 h-full w-full object-cover opacity-70 mix-blend-luminosity transition duration-500 group-hover:scale-105 group-hover:opacity-90" />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#090a0f] via-transparent to-transparent" />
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
