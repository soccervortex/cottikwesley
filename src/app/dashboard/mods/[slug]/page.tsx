import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Bars, Stat } from "@/components/Bits";
import { DepsManager, EditModForm, GalleryManager } from "@/components/DashboardForms";
import UploadWizard from "@/components/UploadWizard";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { dailyDownloads, depsOf, galleryOf, listGames, modBySlug, modDescription, versionsOf } from "@/lib/queries";
import { stripeEnabled } from "@/lib/stripe";
import { dateOf, fmt, mb } from "@/lib/ui";
export const metadata: Metadata = { title: "Manage mod", robots: { index: false } };
export const dynamic = "force-dynamic";
export default async function Manage({ params, searchParams }: { params: { slug: string }; searchParams: { published?: string } }) {
  const u = await getUser(); if (!u) redirect(`/login?next=/dashboard/mods/${params.slug}`);
  const m = await modBySlug(params.slug);
  if (!m || (m.author_id !== u.id && u.role === "user")) notFound();
  const vs = await versionsOf(m.id, true), days = await dailyDownloads([m.id], 30);
  const row = await db().prepare("SELECT source_url,issues_url FROM mods WHERE id=?").get(m.id) as { source_url: string; issues_url: string };
  return (<div className="wrap py-10"><nav aria-label="Breadcrumb" className="mb-3 text-sm text-muted"><Link href="/dashboard" className="hover:text-ink">Dashboard</Link> / {m.name}</nav>
    <h1 className="text-3xl">{m.name}</h1>
    {searchParams.published ? <p role="status" className="mt-4 rounded-md border border-dl/40 bg-dl/10 p-3 text-sm text-dl2">{m.status === "approved" ? "Published. Your mod is live." : "Uploaded. A moderator will review your mod before it appears publicly."}</p> : null}
    <p className="mt-2 text-sm text-muted">Status: <span className="text-ink">{m.status}</span>{m.reject_reason ? ` (${m.reject_reason})` : ""} · <Link className="text-accent2 underline" href={`/mods/${m.slug}`}>View public page</Link></p>
    <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4"><Stat label="Downloads" value={fmt(m.downloads)} /><Stat label="Last 30 days" value={fmt(days.reduce((a, d) => a + d.count, 0))} /><Stat label="Followers" value={String(m.followers)} /><Stat label="Rating" value={m.rating_count ? m.rating.toFixed(1) : "none"} hint={`${m.rating_count} ratings`} /></div>
    <section className="panel mt-6 p-5"><h2 className="mb-3 text-base">Downloads per day</h2><Bars data={days} label="Downloads per day over the last 30 days" /></section>
    <h2 className="h2 mb-4 mt-10">Versions</h2>
    <div className="panel relative overflow-x-auto"><table className="w-full text-left text-sm"><thead className="text-xs uppercase tracking-[.08em] text-muted"><tr><th className="p-3 font-medium">Version</th><th className="font-medium">Channel</th><th className="font-medium">Game</th><th className="font-medium">Size</th><th className="font-medium">Downloads</th><th className="p-3 font-medium">Date</th></tr></thead><tbody className="divide-y divide-line">{vs.map((v) => <tr key={v.id}><td className="p-3 text-ink">{v.version}</td><td>{v.channel}</td><td className="tnum">{v.game_versions.join(", ")}</td><td className="tnum">{mb(v.size)}</td><td className="tnum">{v.downloads}</td><td className="p-3">{dateOf(v.created_at)}</td></tr>)}</tbody></table></div>
    <h2 className="h2 mb-4 mt-10">Upload a new version</h2>
    <UploadWizard games={await listGames()} existing={{ slug: m.slug, game: m.game_slug, name: m.name }} premiumEnabled={stripeEnabled()} />
    <h2 className="h2 mb-4 mt-10">Gallery</h2>
    <GalleryManager slug={m.slug} images={await galleryOf(m.id)} />
    <h2 className="h2 mb-4 mt-10">Dependencies</h2>
    <DepsManager slug={m.slug} deps={await depsOf(m.id)} />
    <h2 className="h2 mb-4 mt-10">Edit details</h2>
    <EditModForm m={{ slug: m.slug, name: m.name, summary: m.summary, description: await modDescription(m.id), category: m.category, license: m.license, source_url: row.source_url, issues_url: row.issues_url }} /></div>);
}
