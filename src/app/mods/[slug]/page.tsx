import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/store";
import { fmt, gradient, rating } from "@/lib/ui";
export const dynamic = "force-dynamic";
export default function ModPage({ params }: { params: { slug: string } }) {
  const m = db.mods.find((x) => x.slug === params.slug);
  if (!m) notFound();
  const v = m.version.split(".").map(Number);
  const versions = [m.version, ...(v[2] > 0 ? [`${v[0]}.${v[1]}.${v[2] - 1}`] : []), "0.9.0"];
  return (<div className="space-y-6"><nav aria-label="Breadcrumb" className="text-sm text-muted"><Link href="/mods" className="hover:text-white">Mods</Link> / <span className="text-slate-300">{m.name}</span></nav>
    <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
      <div className="space-y-8 min-w-0">
        <div className="relative flex aspect-[2/1] items-end overflow-hidden rounded-3xl border border-line p-6 shadow-soft" style={{ background: gradient(m) }}>
          <span aria-hidden className="absolute right-6 top-2 font-display text-[10rem] font-extrabold leading-none text-white/10">{m.name[0]}</span>
          <div className="relative"><span className="rounded-full bg-black/50 px-3 py-1 text-xs font-semibold text-white backdrop-blur">{m.category}</span><h1 className="mt-3 font-display text-3xl font-extrabold text-white sm:text-5xl">{m.name}</h1></div></div>
        <section><h2 className="mb-2 font-display text-xl font-bold text-white">About this mod</h2><p className="leading-relaxed text-slate-300">{m.description}</p></section>
        <section><h2 className="mb-3 font-display text-xl font-bold text-white">Versions</h2><ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-panel">
          {versions.map((x, i) => <li key={x} className="flex items-center justify-between px-4 py-3 text-sm"><span className="text-white">v{x} {i === 0 && <span className="ml-2 rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-ink">Latest</span>}</span>
            <a className="text-accent hover:underline" href={`/api/v1/download?slug=${m.slug}`}>Download</a></li>)}</ul></section></div>
      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start"><div className="card space-y-4 p-5 hover:translate-y-0">
        <a className="btn w-full !py-3.5 !text-base" href={`/api/v1/download?slug=${m.slug}`}>Download v{m.version}</a>
        <dl className="grid grid-cols-3 gap-2 text-center"><div><dt className="text-xs text-muted">Downloads</dt><dd className="font-display text-lg font-bold text-white">{fmt(m.downloads)}</dd></div><div><dt className="text-xs text-muted">Rating</dt><dd className="font-display text-lg font-bold text-accent">★ {rating(m).toFixed(1)}</dd></div><div><dt className="text-xs text-muted">Size</dt><dd className="font-display text-lg font-bold text-white">{(m.sizeBytes / 1e6).toFixed(1)} MB</dd></div></dl></div>
        <div className="card flex items-center gap-3 p-5 hover:translate-y-0"><span className="grid h-12 w-12 place-items-center rounded-full bg-accent font-display text-xl font-extrabold text-ink">{m.author[0].toUpperCase()}</span>
          <div><p className="text-xs text-muted">Created by</p><p className="font-semibold text-white">{m.author}</p><p className="text-xs text-muted">Game: {m.game}</p></div></div></aside></div></div>);
}
