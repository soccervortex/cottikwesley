import type { Metadata } from "next";
import { EarningsCalc, PlusCheckout, Waitlist } from "@/components/PremiumBits";
import { Check } from "@/components/Icons";
import { getUser } from "@/lib/auth";
import { stripeEnabled } from "@/lib/stripe";
export const metadata: Metadata = { title: "Premium and creator payouts", description: "ModPlatform Plus and how creators are paid." };
export const dynamic = "force-dynamic";
const perks = ["No ads", "Faster downloads through the CDN edge", "Cloud-synced modpacks across your PCs", "Automatic mod updates in the companion", "Download Plus mods from creators who opt in", "Early access to betas", "70% of every Plus payment goes to creators"];
export default async function Premium({ searchParams }: { searchParams: { plus?: string } }) {
  const u = await getUser(), on = stripeEnabled();
  return (<div className="wrap py-10"><p className="eyebrow">Premium</p><h1 className="mt-1 max-w-2xl text-4xl" style={{ letterSpacing: "-0.03em" }}>Support the people who make your mods</h1><p className="mt-3 max-w-xl text-muted">One subscription, shared with creators by how much you actually download. No hidden cuts, a published rate and a monthly statement.</p>
    {searchParams.plus ? <p role="status" className="mt-4 rounded-md border border-dl/40 bg-dl/10 p-3 text-sm text-dl2">Thanks! Your Plus plan activates as soon as payment is confirmed.</p> : null}
    <div className="mt-10 grid gap-6 lg:grid-cols-2">
      <section className="panel p-6" aria-labelledby="plus"><h2 id="plus" className="text-xl">Plus for players</h2><p className="mt-1 text-3xl font-semibold text-ink tnum">€5<span className="text-base font-normal text-muted"> / month</span></p>
        <ul className="my-5 space-y-2.5 text-sm">{perks.map((p) => <li key={p} className="flex gap-2"><Check c="mt-0.5 h-4 w-4 shrink-0 text-dl" />{p}</li>)}</ul><PlusCheckout enabled={on} loggedIn={!!u} isPlus={u?.plan === "plus"} />
        {!on ? <div className="mt-5 border-t border-line pt-5"><p className="mb-2 text-sm text-ink">Get an email when Plus opens</p><Waitlist /></div> : null}</section>
      <section className="panel p-6" aria-labelledby="pay"><h2 id="pay" className="text-xl">Creator payouts</h2>
        <ol className="my-5 space-y-3 text-sm text-soft"><li><span className="text-ink">1. Pool.</span> 70% of Plus revenue, 75% for creators above 100k monthly downloads, is shared with creators. The rest covers payment fees, scanning and hosting.</li><li><span className="text-ink">2. Share.</span> Each creator gets a share of the pool by their portion of Plus member downloads that month.</li><li><span className="text-ink">3. Payout.</span> Paid monthly through Stripe Connect once you pass $20 in earnings. Balances roll over.</li></ol>
        <EarningsCalc /></section></div>
    <section className="mt-10 panel p-6"><h2 className="text-lg">Status</h2><p className="mt-2 text-sm text-muted">{on ? "Payments are live." : "Payments are prepared but switched off. They activate automatically when the operator sets the Stripe keys (STRIPE_SECRET_KEY, STRIPE_PRICE_PLUS, STRIPE_WEBHOOK_SECRET). Until then nothing is charged and all mods stay free to download."}</p></section></div>);
}
