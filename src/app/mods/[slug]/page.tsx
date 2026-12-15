import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/store";
import { extras, creatorBy, gameBy } from "@/lib/data";
import { fmt, mb, hueOf } from "@/lib/ui";
import Art from "@/components/Art";
import ModTabs from "@/components/ModTabs";
import ModCard from "@/components/ModCard";
import { Download, Star, Users, Clock } from "@/components/Icons";
export const dynamic = "force-dynamic";
export default function ModPage({ params }: { params: { slug: string } }) {
  const m = db.mods.find((x) => x.slug === params.slug);
  if (!m) notFound();
  const x = extras(m), hue = hueOf(m), g = gameBy(m.game), c = creatorBy(m.author);
  const more = db.mods.filter((o) => o.status === "approved" && o.game === m.game && o.slug !== m.slug).slice(0, 4);
  const stat = (I: React.ReactNode, v: string, l: string) => <div className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-md bg-s2 text-muted">{I}</span><div><p className="whitespace-nowrap font-semibold text-ink tnum">{v}</p><p className="text-xs text-muted">{l}</p></div></div>;
  return (<div className="wrap py-6"><nav aria-label="Breadcrumb" className="mb-5 text-sm text-muted"><Link href="/games" className="hover:text-ink">Games</Link> / <Link href={`/games/${g?.slug ?? ""}`} className="hover:text-ink">{m.game}</Link> / <span className="text-soft">{m.name}</span></nav>
    <header className="flex flex-col gap-5 sm:flex-row sm:items-center"><div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-line2"><Art seed={m.slug + "icon"} hue={hue} /></div>
      <div className="min-w-0 flex-1"><h1 className="text-3xl sm:text-4xl">{m.name}</h1><p className="mt-1.5 max-w-2xl text-muted">{m.summary}</p>
        <div className="mt-3 flex flex-wrap gap-2"><span className="chip">{m.category}</span><span className="chip">{x.loader}</span>{x.gameVersions.map((v) => <span key={v} className="chip">{v}</span>)}</div></div>
      <a href={`/api/v1/download?slug=${m.slug}`} className="btn-dl !h-11 !px-6 !text-base sm:self-start"><Download />Download</a></header>
    <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
      <div className="min-w-0"><ModTabs slug={m.slug} description={m.description} hue={hue} gallery={x.gallery} files={x.files} changelog={x.changelog} comments={x.comments} /></div>
      <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
        <div className="panel space-y-4 p-5"><h2 className="eyebrow !text-xs">Stats</h2><div className="grid grid-cols-2 gap-x-3 gap-y-4">{stat(<Download />, fmt(m.downloads), "Downloads")}{stat(<Users />, fmt(x.followers), "Followers")}{stat(<Star />, x.rating.toFixed(1), `${x.reviews} reviews`)}{stat(<Clock />, (m.updated ?? "").slice(2), "Updated")}</div></div>
        <div className="panel p-5"><h2 className="eyebrow !text-xs">Creator</h2><Link href={`/creators/${m.author}`} className="mt-3 flex items-center gap-3 group"><span className="grid h-11 w-11 place-items-center rounded-full font-semibold text-ink" style={{ background: `hsl(${c?.hue ?? 250} 40% 28%)` }}>{m.author[0].toUpperCase()}</span><div><p className="font-medium text-ink group-hover:underline">{m.author}</p><p className="text-xs text-muted">Member since {c?.joined ?? "2024"}</p></div></Link>
          <Link href={`/creators/${m.author}`} className="btn-ghost mt-4 w-full">View profile</Link></div>
        <div className="panel p-5 text-sm"><h2 className="eyebrow !text-xs">Details</h2><dl className="mt-3 space-y-2">{[["Latest version", "v" + m.version], ["Size", mb(m.sizeBytes)], ["License", x.license], ["Game", m.game]].map(([k, v]) => <div key={k} className="flex justify-between"><dt className="text-muted">{k}</dt><dd className="text-ink">{v}</dd></div>)}</dl></div></aside></div>
    {more.length > 0 && <section className="mt-16" aria-labelledby="mm"><h2 id="mm" className="h2 mb-5">More for {m.game}</h2><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{more.map((o) => <ModCard key={o.id} m={o} />)}</div></section>}</div>);
}
