import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Thumb from "@/components/Thumb";
import { Avatar, Prose } from "@/components/Bits";
import { CommentForm, DeleteComment, FollowButtons, RateStars, ReportButton } from "@/components/ModActions";
import { Download } from "@/components/Icons";
import { getUser, isStaff } from "@/lib/auth";
import { commentsOf, modBySlug, modDescription, userState, versionsOf } from "@/lib/queries";
import { ago, dateOf, fmt, iconUrl, mb } from "@/lib/ui";
export const dynamic = "force-dynamic";
const visible = (m: NonNullable<ReturnType<typeof modBySlug>>, u: ReturnType<typeof getUser>) => m.status === "approved" || (!!u && (u.id === m.author_id || isStaff(u)));
export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const m = modBySlug(params.slug);
  if (!m || m.status !== "approved") return { title: "Mod not found", robots: { index: false } };
  const img = iconUrl(m);
  return { title: `${m.name} for ${m.game}`, description: m.summary, alternates: { canonical: `/mods/${m.slug}` }, openGraph: { type: "website", title: `${m.name} for ${m.game}`, description: m.summary, ...(img ? { images: [img] } : {}) } };
}
const TABS = [["description", "Description"], ["versions", "Versions"], ["changelog", "Changelog"], ["comments", "Comments"]] as const;
export default function ModPage({ params, searchParams }: { params: { slug: string }; searchParams: { tab?: string } }) {
  const u = getUser(), m = modBySlug(params.slug);
  if (!m || !visible(m, u)) notFound();
  const tab = TABS.some(([k]) => k === searchParams.tab) ? searchParams.tab! : "description";
  const versions = versionsOf(m.id), latest = versions.find((v) => v.channel === "release") ?? versions[0], st = userState(u?.id, m.id), comments = tab === "comments" ? commentsOf(m.id) : [];
  const owner = !!u && (u.id === m.author_id);
  const ld = { "@context": "https://schema.org", "@type": "SoftwareApplication", name: m.name, description: m.summary, applicationCategory: "GameApplication", operatingSystem: "Any", author: { "@type": "Person", name: m.author }, ...(m.rating_count ? { aggregateRating: { "@type": "AggregateRating", ratingValue: m.rating.toFixed(1), ratingCount: m.rating_count } } : {}) };
  return (<div className="wrap py-8"><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
    <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted"><Link className="hover:text-ink" href="/mods">Mods</Link> / <Link className="hover:text-ink" href={`/games/${m.game_slug}`}>{m.game}</Link> / <span className="text-soft">{m.name}</span></nav>
    {m.status !== "approved" ? <p role="status" className={`mb-5 rounded-md border p-3 text-sm ${m.status === "pending" ? "border-amber-400/30 bg-amber-400/10 text-amber-200" : "border-red-500/30 bg-red-500/10 text-red-300"}`}>{m.status === "pending" ? "This mod is waiting for review and is only visible to you and moderators." : `This mod was rejected: ${m.reject_reason}`}</p> : null}
    <div className="flex flex-col gap-5 sm:flex-row sm:items-center"><div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-line"><Thumb m={m} /></div>
      <div className="min-w-0 flex-1"><h1 className="text-3xl sm:text-4xl">{m.name}</h1><p className="mt-1 text-muted">{m.summary}</p>
        <p className="mt-2 text-sm text-dim">by <Link className="text-soft hover:text-ink" href={`/creators/${m.author}`}>{m.author}</Link> · <span className="tnum">{fmt(m.downloads)}</span> {m.downloads === 1 ? "download" : "downloads"} · {m.category}{m.is_seed ? " · Sample content" : ""}{m.premium ? " · Plus" : ""}</p></div>
      <div className="flex flex-col gap-2 sm:items-end">{latest ? <a className="btn-dl" href={`/api/v1/download?slug=${m.slug}`} download><Download c="h-4 w-4" />Download {latest.version}</a> : <span className="btn-ghost opacity-60">No files yet</span>}{latest ? <span className="text-xs text-muted tnum">{mb(latest.size)} · {latest.game_versions.join(", ")} · {latest.loaders.join(", ")}</span> : null}</div></div>
    <div className="mt-6 flex flex-wrap items-center justify-between gap-4"><FollowButtons slug={m.slug} loggedIn={!!u} following={st.following} favorited={st.favorited} followers={m.followers} favorites={m.favorites} />{m.status === "approved" ? <RateStars slug={m.slug} loggedIn={!!u} mine={st.rating} avg={m.rating} count={m.rating_count} /> : null}</div>
    {owner ? <p className="mt-4 text-sm"><Link className="text-accent2 underline" href={`/dashboard/mods/${m.slug}`}>Manage this mod</Link></p> : null}
    <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_300px]"><div className="min-w-0">
      <div role="tablist" aria-label="Mod sections" className="flex gap-1 overflow-x-auto border-b border-line">{TABS.map(([k, l]) => <Link key={k} role="tab" aria-selected={tab === k} scroll={false} href={`/mods/${m.slug}?tab=${k}`} className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-sm ${tab === k ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"}`}>{l}{k === "versions" ? ` (${versions.length})` : ""}</Link>)}</div>
      <div role="tabpanel" className="py-6">
        {tab === "description" && <Prose text={modDescription(m.id) || m.summary} />}
        {tab === "versions" && (versions.length ? <div className="relative overflow-x-auto"><table className="w-full text-left text-sm"><thead className="text-xs uppercase tracking-[.08em] text-muted"><tr><th className="py-2 pr-4 font-medium">Version</th><th className="pr-4 font-medium">Game</th><th className="pr-4 font-medium">Loader</th><th className="pr-4 font-medium">Size</th><th className="pr-4 font-medium">Downloads</th><th className="font-medium"><span className="sr-only">Download</span></th></tr></thead>
          <tbody className="divide-y divide-line">{versions.map((v) => <tr key={v.id}><td className="py-3 pr-4 text-ink">{v.version} <span className={`chip !py-0 ${v.channel === "release" ? "" : "!text-amber-300"}`}>{v.channel}</span><div className="text-xs text-dim">{dateOf(v.created_at)}</div></td><td className="pr-4 tnum">{v.game_versions.join(", ")}</td><td className="pr-4">{v.loaders.join(", ")}</td><td className="pr-4 tnum">{mb(v.size)}</td><td className="pr-4 tnum">{v.downloads.toLocaleString("en")}</td><td className="text-right"><a className="btn-ghost" href={`/api/v1/download?slug=${m.slug}&version=${encodeURIComponent(v.version)}`} download aria-label={`Download version ${v.version}`}>Download</a></td></tr>)}</tbody></table></div> : <p className="text-muted">No versions published yet.</p>)}
        {tab === "changelog" && (versions.length ? <ol className="space-y-6">{versions.map((v) => <li key={v.id}><h3 className="text-base">{v.version} <span className="text-sm font-normal text-dim">{dateOf(v.created_at)}</span></h3><Prose text={v.changelog || "No notes for this version."} /></li>)}</ol> : <p className="text-muted">Nothing to show yet.</p>)}
        {tab === "comments" && <div className="space-y-6"><CommentForm slug={m.slug} loggedIn={!!u} />{comments.length ? <ul className="space-y-5">{comments.map((c) => <li key={c.id} className="flex gap-3"><Avatar name={c.username} hue={c.hue} size={36} /><div className="min-w-0 flex-1"><p className="text-sm"><Link className="font-medium text-ink hover:underline" href={`/creators/${c.username}`}>{c.username}</Link> <span className="text-dim">{ago(c.created_at)}</span></p><p className="mt-1 whitespace-pre-wrap break-words text-soft">{c.body}</p><div className="mt-1 flex gap-3">{u && (u.id === c.user_id || owner || isStaff(u)) ? <DeleteComment slug={m.slug} id={c.id} /> : null}<ReportButton type="comment" id={c.id} loggedIn={!!u} /></div></div></li>)}</ul> : <p className="text-muted">No comments yet. Start the conversation.</p>}</div>}
      </div></div>
      <aside className="space-y-4"><div className="panel p-5 text-sm"><h2 className="mb-3 text-base">Details</h2><dl className="space-y-2.5">{[["Game", <Link key="g" className="text-accent2 hover:underline" href={`/games/${m.game_slug}`}>{m.game}</Link>], ["Game versions", m.game_versions.join(", ") || "n/a"], ["Loaders", m.loaders.join(", ") || "n/a"], ["License", m.license], ["Published", dateOf(m.created_at)], ["Updated", ago(m.updated_at)]].map(([k, v]) => <div key={String(k)} className="flex justify-between gap-4"><dt className="text-muted">{k}</dt><dd className="text-right text-ink">{v}</dd></div>)}</dl></div>
        <div className="panel flex items-center gap-3 p-5"><Avatar name={m.author} hue={m.hue} /><div><p className="text-xs text-muted">Creator</p><Link className="font-medium text-ink hover:underline" href={`/creators/${m.author}`}>{m.author}</Link></div></div>
        <div className="px-1"><ReportButton type="mod" id={m.id} loggedIn={!!u} /></div></aside></div></div>);
}
