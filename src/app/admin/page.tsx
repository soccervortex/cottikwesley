import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Empty } from "@/components/Bits";
import { ModerateButtons, ReportButtons } from "@/components/DashboardForms";
import { db } from "@/lib/db";
import { getUser, isStaff } from "@/lib/auth";
import { modById, searchMods } from "@/lib/queries";
import { ago } from "@/lib/ui";
import { scannerStatus } from "@/lib/moderation";
import { mailEnabled } from "@/lib/mail";
import { connectEnabled } from "@/lib/connect";
import TakedownDone from "@/components/TakedownDone";
import GameDecision from "@/components/GameDecision";
import GameArtUpload from "@/components/GameArtUpload";
import { ClaimDecision } from "@/components/ClaimButton";
export const metadata: Metadata = { title: "Moderation", robots: { index: false } };
export const dynamic = "force-dynamic";
export default async function Admin() {
  const u = await getUser(); if (!u) redirect("/login?next=/admin"); if (!isStaff(u)) notFound();
  const queue = (await searchMods({ status: "pending", per: 100, sort: "newest" })).rows;
  const reports = await db().prepare("SELECT r.*,(SELECT username FROM users WHERE id=r.reporter_id) AS reporter FROM reports r WHERE status='open' ORDER BY id DESC LIMIT 100").all() as { id: number; target_type: string; target_id: number; reason: string; details: string; reporter: string; created_at: string }[];
  const repMods = new Map<number, Awaited<ReturnType<typeof modById>>>(await Promise.all(reports.map(async (r) => [r.id, r.target_type === "mod" ? await modById(r.target_id) : null] as const)));
  const claims = await db().prepare("SELECT c.id,c.status,c.method,c.proof,c.verified_at,m.slug,m.name,u.username,(SELECT COUNT(*) FROM claim_objections o WHERE o.claim_id=c.id) AS objections FROM claims c JOIN mods m ON m.id=c.mod_id JOIN users u ON u.id=c.user_id WHERE c.status IN ('review','verified') ORDER BY c.id LIMIT 50").all() as { id: number; status: string; method: string; proof: string; verified_at: string | null; slug: string; name: string; username: string; objections: number }[];
  const scan = await scannerStatus();
  const art = await db().prepare("SELECT slug,name,banner FROM games ORDER BY (banner IS NOT NULL), name LIMIT 300").all() as { slug: string; name: string; banner: string | null }[];
  const games = await db().prepare("SELECT slug,name,steam_id FROM games WHERE status='pending' ORDER BY name LIMIT 100").all() as { slug: string; name: string; steam_id: number | null }[];
  const takedowns = await db().prepare("SELECT * FROM takedowns WHERE status='open' ORDER BY id DESC LIMIT 50").all() as { id: number; name: string; email: string; kind: string; url: string; details: string; created_at: string }[];
  const notes: [boolean, string][] = [[scan.mode !== "up", `Malware scanning: ${scan.detail}`], [!mailEnabled(), "Email is not configured (RESEND_API_KEY or SMTP_HOST): reset and confirmation links are only written to the server log."], [!connectEnabled(), "Stripe is not configured: Plus and creator payouts are off."], [!process.env.DATA_DIR, "DATA_DIR is not set: data may be lost on redeploy."]];
  return (<div className="wrap py-10"><p className="eyebrow">Moderation</p><h1 className="mt-1 text-3xl">Review queue</h1>
    <div className="mt-4 space-y-2" aria-label="Setup warnings">{notes.filter(([on]) => on).map(([, t]) => <p key={t} role="status" className="rounded-md border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-200">{t}</p>)}{scan.mode === "up" ? <p className="text-sm text-dl2">ClamAV is connected.</p> : null}</div>
    <h2 className="h2 mb-4 mt-8">Suggested games ({games.length})</h2>
    {games.length ? <ul className="space-y-3">{games.map((g) => <li key={g.slug} className="panel flex flex-wrap items-center justify-between gap-4 p-4"><span className="text-ink">{g.name} <span className="text-sm text-muted">{g.steam_id ? "Steam" : "Wikidata"}</span></span><GameDecision slug={g.slug} /></li>)}</ul> : <p className="text-muted">No games waiting.</p>}
    <h2 className="h2 mb-4 mt-8">Game images ({art.filter((g) => !g.banner).length} missing)</h2>
    <ul className="panel divide-y divide-line">{art.map((g) => <li key={g.slug} className="flex flex-wrap items-center justify-between gap-3 p-4"><span className="text-ink">{g.name} {g.banner ? null : <span className="chip !py-0">no image</span>}</span><GameArtUpload slug={g.slug} name={g.name} /></li>)}</ul>
    <h2 className="h2 mb-4 mt-8">Pending mods ({queue.length})</h2>
    {queue.length ? <ul className="space-y-3">{queue.map((m) => <li key={m.id} className="panel flex flex-wrap items-center justify-between gap-4 p-4"><div className="min-w-0"><Link className="font-medium text-ink hover:underline" href={`/mods/${m.slug}`}>{m.name}</Link><p className="text-sm text-muted">{m.game} · by {m.author} · {m.version ?? "no file"} · {ago(m.created_at)}</p><p className="mt-1 text-sm text-soft">{m.summary}</p></div><ModerateButtons slug={m.slug} /></li>)}</ul> : <Empty title="Queue is empty" text="New mods from first time creators appear here." />}
    <h2 className="h2 mb-4 mt-10">Open reports ({reports.length})</h2>
    {reports.length ? <ul className="space-y-3">{reports.map((r) => { const m = repMods.get(r.id) ?? null; return <li key={r.id} className="panel flex flex-wrap items-center justify-between gap-4 p-4"><div className="min-w-0"><p className="text-sm text-ink">{r.target_type === "mod" ? (m ? <Link className="hover:underline" href={`/mods/${m.slug}`}>{m.name}</Link> : "Deleted mod") : `Comment #${r.target_id}`} <span className="chip !py-0">{r.reason}</span></p><p className="text-sm text-muted">{r.details || "No details"} · by {r.reporter ?? "unknown"} · {ago(r.created_at)}</p></div><ReportButtons id={r.id} type={r.target_type} /></li>; })}</ul> : <Empty title="No open reports" text="Nothing needs attention." />}
    <h2 className="h2 mb-4 mt-10">Mod claims ({claims.length})</h2>
    {claims.length ? <ul className="space-y-3">{claims.map((c) => <li key={c.id} className="panel p-4 text-sm"><Link className="text-ink hover:underline" href={`/mods/${c.slug}`}>{c.name}</Link> claimed by {c.username} ({c.status}, {c.method}{c.verified_at ? ", verified " + c.verified_at : ""}), objections: {c.objections}{c.proof ? <span className="block text-muted">Proof: {c.proof}</span> : null}<ClaimDecision id={c.id} /></li>)}</ul> : <p className="text-muted">No claims waiting.</p>}
    <h2 className="h2 mb-4 mt-10">Copyright and takedown requests ({takedowns.length})</h2>
    {takedowns.length ? <ul className="space-y-3">{takedowns.map((t) => <li key={t.id} className="panel flex flex-wrap items-center justify-between gap-4 p-4"><div className="min-w-0"><p className="text-sm text-ink">#{t.id} {t.kind} from {t.name} (<a className="underline" href={`mailto:${t.email}`}>{t.email}</a>) · {ago(t.created_at)}</p><p className="break-all text-sm text-muted">{t.url}</p><p className="mt-1 whitespace-pre-wrap text-sm text-soft">{t.details}</p></div><TakedownDone id={t.id} /></li>)}</ul> : <Empty title="No requests" text="Takedown requests from the public form appear here." />}</div>);
}
