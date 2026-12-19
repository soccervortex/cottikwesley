import type { Metadata } from "next";
import Link from "next/link";
import EarlyCreatorForm from "@/components/EarlyCreatorForm";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { listGames } from "@/lib/queries";
export const metadata: Metadata = { title: "Early Creator Program", description: "Indie modders: claim your profile, publish original mods and earn from day one.", alternates: { canonical: "/early-creators" } };
export const dynamic = "force-dynamic";
const steps = [["Create an account", "Free, no imports. Your profile is yours from the first minute."], ["Apply below", "Tell us what you make. Original work only. We review by hand."], ["Claim your profile", "Add a GitHub link and bio in Settings so players can trust who you are."], ["Upload your mods", "Every upload is scanned and gets a public security badge."]];
export default async function EarlyCreators() {
  const u = await getUser(), games = (await listGames()).map((g) => ({ slug: g.slug, name: g.name }));
  const app = u ? ((await db().prepare("SELECT status FROM early_creators WHERE user_id=?").get(u.id)) as { status: string } | undefined)?.status ?? null : null;
  return (<div className="wrap py-10"><p className="eyebrow">Early Creator Program</p><h1 className="mt-1 max-w-2xl text-4xl" style={{ letterSpacing: "-0.03em" }}>Build the platform with us</h1>
    <p className="mt-3 max-w-2xl text-muted">We are new and we only list mods from the people who made them. Early Creators get a founder badge, priority review, a direct line to us and the same 70% to 75% revenue share as everyone, plus 0% fee on tips.</p>
    <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{steps.map(([t, d], i) => <li key={t} className="card p-5"><p className="text-xs text-muted">Step {i + 1}</p><h2 className="mt-1 text-base">{t}</h2><p className="mt-1 text-sm text-muted">{d}</p></li>)}</ol>
    <div className="mt-10 max-w-xl">{u ? <EarlyCreatorForm games={games} status={app} /> : <div className="panel p-6 text-sm"><p className="text-soft">Create a free account first, then come back to apply.</p><div className="mt-4 flex gap-3"><Link href="/register" className="btn">Create account</Link><Link href="/login" className="btn-ghost">Log in</Link></div></div>}</div></div>);
}
