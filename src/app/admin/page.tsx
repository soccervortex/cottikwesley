import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Empty } from "@/components/Bits";
import { ModerateButtons, ReportButtons } from "@/components/DashboardForms";
import { db } from "@/lib/db";
import { getUser, isStaff } from "@/lib/auth";
import { modById, searchMods } from "@/lib/queries";
import { ago } from "@/lib/ui";
export const metadata: Metadata = { title: "Moderation", robots: { index: false } };
export const dynamic = "force-dynamic";
export default function Admin() {
  const u = getUser(); if (!u) redirect("/login?next=/admin"); if (!isStaff(u)) notFound();
  const queue = searchMods({ status: "pending", per: 100, sort: "newest" }).rows;
  const reports = db().prepare("SELECT r.*,(SELECT username FROM users WHERE id=r.reporter_id) AS reporter FROM reports r WHERE status='open' ORDER BY id DESC LIMIT 100").all() as { id: number; target_type: string; target_id: number; reason: string; details: string; reporter: string; created_at: string }[];
  return (<div className="wrap py-10"><p className="eyebrow">Moderation</p><h1 className="mt-1 text-3xl">Review queue</h1>
    <h2 className="h2 mb-4 mt-8">Pending mods ({queue.length})</h2>
    {queue.length ? <ul className="space-y-3">{queue.map((m) => <li key={m.id} className="panel flex flex-wrap items-center justify-between gap-4 p-4"><div className="min-w-0"><Link className="font-medium text-ink hover:underline" href={`/mods/${m.slug}`}>{m.name}</Link><p className="text-sm text-muted">{m.game} · by {m.author} · {m.version ?? "no file"} · {ago(m.created_at)}</p><p className="mt-1 text-sm text-soft">{m.summary}</p></div><ModerateButtons slug={m.slug} /></li>)}</ul> : <Empty title="Queue is empty" text="New mods from first time creators appear here." />}
    <h2 className="h2 mb-4 mt-10">Open reports ({reports.length})</h2>
    {reports.length ? <ul className="space-y-3">{reports.map((r) => { const m = r.target_type === "mod" ? modById(r.target_id) : null; return <li key={r.id} className="panel flex flex-wrap items-center justify-between gap-4 p-4"><div className="min-w-0"><p className="text-sm text-ink">{r.target_type === "mod" ? (m ? <Link className="hover:underline" href={`/mods/${m.slug}`}>{m.name}</Link> : "Deleted mod") : `Comment #${r.target_id}`} <span className="chip !py-0">{r.reason}</span></p><p className="text-sm text-muted">{r.details || "No details"} · by {r.reporter ?? "unknown"} · {ago(r.created_at)}</p></div><ReportButtons id={r.id} type={r.target_type} /></li>; })}</ul> : <Empty title="No open reports" text="Nothing needs attention." />}</div>);
}
