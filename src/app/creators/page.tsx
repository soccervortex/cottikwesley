import type { Metadata } from "next";
import Link from "next/link";
import { Avatar, Empty } from "@/components/Bits";
import { creators } from "@/lib/queries";
import { fmt } from "@/lib/ui";
export const metadata: Metadata = { title: "Creators", description: "The people making mods." };
export const dynamic = "force-dynamic";
export default async function Creators() {
  const list = await creators(60);
  return (<div className="wrap py-10"><p className="eyebrow">Creators</p><h1 className="mt-1 text-3xl">The people behind the mods</h1>
    <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{list.length ? list.map((c) => <Link key={c.id} href={`/creators/${c.username}`} className="card p-5"><div className="flex items-center gap-3"><Avatar name={c.username} hue={c.hue} src={c.avatar_url} size={44} /><div className="min-w-0"><p className="truncate font-medium text-ink">{c.username}</p><p className="text-xs text-muted tnum">{c.mods} mods · {fmt(c.downloads)} downloads</p></div></div><p className="mt-3 line-clamp-2 text-sm text-muted">{c.bio || "No bio yet."}</p></Link>) : <div className="sm:col-span-3"><Empty title="No creators yet" text="Publish the first mod." href="/upload" cta="Upload" /></div>}</div></div>);
}
