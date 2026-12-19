import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ModCard from "@/components/ModCard";
import { Avatar, Empty } from "@/components/Bits";
import { FollowCreator } from "@/components/ModActions";
import { TipBox } from "@/components/MoneyBits";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { creatorByName, searchMods } from "@/lib/queries";
import { dateOf, fmt } from "@/lib/ui";
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: { name: string } }): Promise<Metadata> {
  const c = await creatorByName(params.name);
  return c ? { title: `${c.username} on ModPlatform`, description: c.bio || `${c.mods} mods by ${c.username}` } : { title: "Creator not found" };
}
export default async function Creator({ params }: { params: { name: string } }) {
  const c = await creatorByName(params.name);
  const u = await getUser();
  if (!c) notFound();
  const tipInfo = (await db().prepare("SELECT connect_ready,paypal_url FROM users WHERE id=?").get(c.id)) as { connect_ready: number; paypal_url: string } | undefined;
  const mods = (await searchMods({ author: c.id, sort: "downloads", per: 48 })).rows;
  const following = !!u && !!await db().prepare("SELECT 1 FROM creator_follows WHERE user_id=? AND creator_id=?").get(u.id, c.id);
  return (<div className="wrap py-10"><div className="flex flex-wrap items-center gap-5"><Avatar name={c.username} hue={c.hue} size={72} src={c.avatar_url} /><div className="min-w-0 flex-1"><h1 className="text-3xl">{c.username}</h1><p className="mt-1 max-w-xl text-muted">{c.bio || "No bio yet."}</p>
    <p className="mt-2 text-sm text-dim tnum">Joined {dateOf(c.created_at)} · {c.mods} mods · {fmt(c.downloads)} downloads</p>{c.external_url ? <p className="mt-1 text-sm"><a className="text-accent2 underline" href={c.external_url} target="_blank" rel="noopener noreferrer nofollow">Original profile</a></p> : null}</div>
    {u?.id === c.id ? null : <FollowCreator name={c.username} loggedIn={!!u} following={following} count={c.followers} />}</div>
    <TipBox creator={c.username} card={!!tipInfo?.connect_ready} paypal={tipInfo?.paypal_url || ""} />
    <h2 className="h2 mb-5 mt-10">Mods</h2>{mods.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{mods.map((m) => <ModCard key={m.id} m={m} />)}</div> : <Empty title="No published mods yet" text="Mods appear here after they pass review." />}</div>);
}
