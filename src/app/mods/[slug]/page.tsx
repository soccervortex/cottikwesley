import { notFound } from "next/navigation";
import { db } from "@/lib/store";
export const dynamic = "force-dynamic";
export default function ModPage({ params }: { params: { slug: string } }) {
  const m = db.mods.find((x) => x.slug === params.slug);
  if (!m) notFound();
  return (<div className="grid gap-6 md:grid-cols-[1fr_280px]">
    <div><div className="mb-4 h-56 rounded-lg bg-panel2/50" /><h1 className="text-3xl font-bold text-white">{m.name}</h1><p className="mt-1 text-slate-400">by {m.author} · {m.game} · {m.category}</p><p className="mt-4">{m.description}</p></div>
    <aside className="card space-y-2"><a className="btn w-full text-center" href={`/api/v1/download?slug=${m.slug}`}>Download v{m.version}</a>
      <p className="text-sm">{m.downloads.toLocaleString()} downloads</p><p className="text-sm">{(m.sizeBytes / 1e6).toFixed(1)} MB</p></aside></div>);
}
