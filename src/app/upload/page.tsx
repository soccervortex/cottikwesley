import type { Metadata } from "next";
import Link from "next/link";
import UploadWizard from "@/components/UploadWizard";
import { getUser } from "@/lib/auth";
import { listGames } from "@/lib/queries";
import { stripeEnabled } from "@/lib/stripe";
export const metadata: Metadata = { title: "Publish a mod" };
export const dynamic = "force-dynamic";
export default async function Upload() {
  const u = await getUser();
  return (<div className="wrap py-10"><div className="mx-auto max-w-2xl"><p className="eyebrow">Upload</p><h1 className="mt-1 text-3xl">Publish a mod</h1><p className="mb-8 mt-2 text-muted">Files are scanned automatically. Your first mod is reviewed by a moderator, after that your updates go live right away.</p></div>
    {u ? <UploadWizard games={await listGames()} premiumEnabled={stripeEnabled()} /> : <div className="panel mx-auto max-w-2xl p-8 text-center"><h2 className="text-lg">Log in to upload</h2><p className="mt-2 text-sm text-muted">You need a free account to publish mods.</p><div className="mt-5 flex justify-center gap-3"><Link className="btn" href="/login?next=/upload">Log in</Link><Link className="btn-ghost" href="/register?next=/upload">Sign up</Link></div></div>}</div>);
}
