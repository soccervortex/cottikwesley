import type { Metadata } from "next";
import Link from "next/link";
import { NewBounty } from "@/components/MoneyBits";
import { getUser } from "@/lib/auth";
import { listBounties } from "@/lib/bounties";
import { listGames } from "@/lib/queries";
export const metadata: Metadata = { title: "Mod bounties", description: "Crowdfund the mods and updates you want. Money is held until the creator delivers.", alternates: { canonical: "/bounties" } };
export const dynamic = "force-dynamic";
export default async function Bounties() {
  const [u, bs, games] = await Promise.all([getUser(), listBounties(), listGames()]);
  return (<div className="wrap py-10"><p className="eyebrow">Mod bounties</p><h1 className="mt-1 text-4xl" style={{ letterSpacing: "-0.03em" }}>Fund the mod you want</h1>
    <p className="mt-3 max-w-2xl text-muted">Pledge money towards a request. It is held by the platform and only paid to the creator after you accept the delivery. If nobody delivers, you get a refund.</p>
    <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]"><ul className="space-y-3">{bs.length ? bs.map((b) => <li key={b.id}><Link href={`/bounties/${b.id}`} className="card block p-4"><div className="flex justify-between gap-3"><span className="font-medium text-ink">{b.title}</span><span className="tnum text-dl2">EUR {(b.held / 100).toFixed(2)}</span></div><p className="mt-1 text-xs text-muted">{b.game} · {b.status} · by {b.requester}</p></Link></li>) : <li className="panel p-6 text-sm text-muted">No bounties yet. Be the first to request a mod.</li>}</ul>
      <NewBounty games={games.map((g) => ({ slug: g.slug, name: g.name }))} loggedIn={!!u} /></div></div>);
}
