import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Bars, Empty, Stat } from "@/components/Bits";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { dailyDownloads, searchMods } from "@/lib/queries";
import { creatorAnalytics, PAYOUT_SCHEDULE } from "@/lib/plus";
import { stripeEnabled } from "@/lib/stripe";
import { fmt } from "@/lib/ui";
export const metadata: Metadata = { title: "Creator dashboard", robots: { index: false } };
export const dynamic = "force-dynamic";
const badge: Record<string, string> = { approved: "text-dl2", pending: "text-amber-300", rejected: "text-red-300" };
export default async function Dashboard() {
  const u = await getUser(); if (!u) redirect("/login?next=/dashboard");
  const all = [...(await searchMods({ author: u.id, status: "approved", per: 100 })).rows, ...(await searchMods({ author: u.id, status: "pending", per: 100 })).rows, ...(await searchMods({ author: u.id, status: "rejected", per: 100 })).rows];
  const days = await dailyDownloads([], 30, u.id), month = days.reduce((a, d) => a + d.count, 0);
  const followers = (await db().prepare("SELECT COUNT(*) c FROM creator_follows WHERE creator_id=?").get(u.id) as { c: number }).c;
  const payouts = await db().prepare("SELECT * FROM payouts WHERE creator_id=? ORDER BY id DESC LIMIT 12").all(u.id) as { id: number; period: string; cents: number; status: string }[];
  const total = all.reduce((a, m) => a + m.downloads, 0);
  const an = await creatorAnalytics(u.id);
  return (<div className="wrap py-10"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="eyebrow">Creator dashboard</p><h1 className="mt-1 text-3xl">Hi, {u.username}</h1></div><Link href="/upload" className="btn">Upload a mod</Link></div>
    <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4"><Stat label="Downloads, 30 days" value={fmt(month)} /><Stat label="Downloads, total" value={fmt(total)} /><Stat label="Mods" value={String(all.length)} /><Stat label="Followers" value={String(followers)} /></div>
    <section className="panel mt-6 p-5"><h2 className="mb-3 text-base">Downloads per day</h2><Bars data={days} label="Downloads per day over the last 30 days" /></section>
    <h2 className="h2 mb-4 mt-10">Your mods</h2>
    {all.length ? <div className="panel relative overflow-x-auto"><table className="w-full text-left text-sm"><thead className="text-xs uppercase tracking-[.08em] text-muted"><tr><th className="p-3 font-medium">Mod</th><th className="font-medium">Status</th><th className="font-medium">Version</th><th className="font-medium">Downloads</th><th className="font-medium">Followers</th><th className="p-3 font-medium"><span className="sr-only">Manage</span></th></tr></thead><tbody className="divide-y divide-line">{all.map((m) => <tr key={m.id}><td className="p-3"><Link href={`/mods/${m.slug}`} className="text-ink hover:underline">{m.name}</Link><div className="text-xs text-dim">{m.game}</div></td><td className={badge[m.status]}>{m.status}</td><td className="tnum">{m.version ?? "none"}</td><td className="tnum">{m.downloads.toLocaleString("en")}</td><td className="tnum">{m.followers}</td><td className="p-3 text-right"><Link className="btn-ghost" href={`/dashboard/mods/${m.slug}`}>Manage</Link></td></tr>)}</tbody></table></div> : <Empty title="You have not published anything yet" text="Upload your first mod. It takes about two minutes." href="/upload" cta="Publish a mod" />}
    <h2 className="h2 mb-4 mt-10">Earnings and payouts</h2>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Stat label="Downloads this month" value={fmt(an.monthDownloads)} /><Stat label="Plus downloads this month" value={fmt(an.plusDownloads)} /><Stat label="Estimated RPM" value={`EUR ${(an.rpm / 100).toFixed(2)}`} /><Stat label="Tips received" value={`EUR ${(an.tipsCents / 100).toFixed(2)}`} /></div>
    <div className="mt-4 grid gap-4 lg:grid-cols-2"><div className="panel p-5 text-sm"><h3 className="text-base">Plus pool this month</h3>
      <p className="mt-2 text-muted">Pool: EUR {(an.poolCents / 100).toFixed(2)} from active Plus members. Your share of Plus downloads is {an.plusDownloads} of {an.poolDownloads}. Creator share: {Math.round(an.share * 100)}%.</p>
      <p className="mt-3 text-2xl tnum">EUR {(an.estCents / 100).toFixed(2)} <span className="text-sm text-muted">estimated so far</span></p>
      <p className="mt-2 text-xs text-dim">Estimate only: it changes with every download and member. RPM is estimated earnings per 1000 downloads of all your mods.</p></div>
      <div className="panel p-5 text-sm"><h3 className="text-base">Payout schedule</h3><ul className="mt-2 space-y-1 text-muted"><li>Computed: {PAYOUT_SCHEDULE.compute}.</li><li>Sent: {PAYOUT_SCHEDULE.transfer}.</li><li>Bank: {PAYOUT_SCHEDULE.stripeToBank}.</li><li>Next run: {an.nextPayout}. Minimum: EUR {(an.minPayoutCents / 100).toFixed(2)}.</li></ul>
      {an.payouts.length ? <ul className="mt-3 divide-y divide-line">{an.payouts.map((p) => <li key={p.period} className="flex justify-between py-2"><span>{p.period}</span><span className="tnum">EUR {(p.cents / 100).toFixed(2)} · {p.status}</span></li>)}</ul> : <p className="mt-3 text-xs text-dim">No payouts yet.</p>}</div></div>
    {an.perMod.length ? <div className="panel mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="text-xs uppercase tracking-[.08em] text-muted"><tr><th className="p-3 font-medium">Mod</th><th className="font-medium">Today</th><th className="font-medium">This month</th></tr></thead><tbody className="divide-y divide-line">{an.perMod.map((m) => <tr key={m.slug}><td className="p-3"><Link className="hover:underline" href={`/mods/${m.slug}`}>{m.name}</Link></td><td className="tnum">{fmt(m.today)}</td><td className="tnum">{fmt(m.month)}</td></tr>)}</tbody></table></div> : null}
  </div>);
}
