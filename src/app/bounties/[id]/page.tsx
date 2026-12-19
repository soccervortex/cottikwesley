import { notFound } from "next/navigation";
import Link from "next/link";
import { BountyActions } from "@/components/MoneyBits";
import { getUser } from "@/lib/auth";
import { bountyById, BOUNTY_FEE_PERCENT } from "@/lib/bounties";
import { db } from "@/lib/db";
export const dynamic = "force-dynamic";
const STEPS = ["open", "claimed", "delivered", "paid"];
export default async function BountyPage({ params }: { params: { id: string } }) {
  const b = await bountyById(Number(params.id)); if (!b) notFound();
  const u = await getUser(), role = !u ? "visitor" : u.role === "admin" ? "admin" : u.id === b.requester_id ? "requester" : u.id === b.claimed_by ? "creator" : "visitor";
  const mods = u ? ((await db().prepare("SELECT slug,name FROM mods WHERE author_id=? AND status='approved' AND game_slug=?").all(u.id, b.game_slug)) as { slug: string; name: string }[]) : [];
  return (<div className="wrap py-10"><Link href="/bounties" className="text-sm text-muted hover:text-ink">All bounties</Link><h1 className="mt-2 text-3xl">{b.title}</h1><p className="mt-1 text-sm text-muted">{b.game} · requested by {b.requester}{b.claimer ? ` · being built by ${b.claimer}` : ""}</p>
    <ol className="mt-6 flex flex-wrap gap-2 text-xs">{STEPS.map((s) => <li key={s} className={`chip ${b.status === s ? "!text-dl2" : ""}`}>{s}</li>)}{b.status === "cancelled" ? <li className="chip !text-red-300">cancelled</li> : null}</ol>
    <p className="mt-6 max-w-2xl whitespace-pre-wrap text-soft">{b.description || "No further details."}</p>
    <p className="mt-6 text-2xl tnum">EUR {(b.held / 100).toFixed(2)} <span className="text-sm text-muted">pledged</span></p>
    {b.mod_slug ? <p className="mt-2 text-sm">Delivered as <Link className="text-accent2 underline" href={`/mods/${b.mod_slug}`}>{b.mod_slug}</Link></p> : null}
    <div className="mt-6 max-w-md">{b.status === "paid" || b.status === "cancelled" ? null : u ? <BountyActions id={b.id} status={b.status} role={role} mods={mods} />  : <p className="text-sm text-muted"><Link className="underline" href="/login">Log in</Link> to pledge.</p>}</div>
    <p className="mt-8 max-w-xl text-xs text-dim">Pledges are charged immediately and held on the ModPlatform Stripe account. When the requester accepts, the creator receives {100 - BOUNTY_FEE_PERCENT}% and ModPlatform keeps {BOUNTY_FEE_PERCENT}%. Cancelling before delivery refunds every pledge.</p></div>);
}
