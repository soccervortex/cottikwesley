import SyncPanel from "@/components/SyncPanel";
import { itemsOf, listDevices } from "@/lib/sync";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import ModCard from "@/components/ModCard";
import { Empty } from "@/components/Bits";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { searchMods } from "@/lib/queries";
export const metadata: Metadata = { title: "My library", robots: { index: false } };
export const dynamic = "force-dynamic";
const claimedIds = async (uid: number) => ((await db().prepare("SELECT id FROM mods WHERE author_id=? AND claimed=1 ORDER BY updated_at DESC").all(uid)) as { id: number }[]).map((r) => r.id);
const ids = async (t: string, uid: number) => ((await db().prepare(`SELECT mod_id FROM ${t} WHERE user_id=? ORDER BY created_at DESC`).all(uid)) as { mod_id: number }[]).map((r) => r.mod_id);
export default async function Library() {
  const u = await getUser(); if (!u) redirect("/login?next=/library");
  const fav = (await searchMods({ ids: await ids("favorites", u.id), per: 100 })).rows, fol = (await searchMods({ ids: await ids("follows", u.id), per: 100 })).rows, cl = (await searchMods({ ids: await claimedIds(u.id), per: 100 })).rows;
  const items = await itemsOf(u.id), devices = await listDevices(u.id);
  return (<div className="wrap py-10"><h1 className="text-3xl">My library</h1>
    <h2 className="h2 mb-4 mt-8">Saved (wishlist)</h2>{fav.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{fav.map((m) => <ModCard key={m.id} m={m} />)}</div> : <Empty title="Nothing saved yet" text="Tap the heart on a mod to save it here." href="/mods" cta="Browse mods" />}
    <h2 className="h2 mb-4 mt-10">Claimed by you</h2>{cl.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{cl.map((m) => <ModCard key={m.id} m={m} />)}</div> : <Empty title="No claimed mods" text="Claim an imported mod that is yours and it shows up here once approved." href="/mods" cta="Browse mods" />}
    <h2 className="h2 mb-4 mt-10">Sync to your PC</h2><SyncPanel items={items} devices={devices} />
    <h2 className="h2 mb-4 mt-10">Following</h2>{fol.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{fol.map((m) => <ModCard key={m.id} m={m} />)}</div> : <Empty title="Not following anything" text="Follow a mod to keep an eye on new versions." href="/mods" cta="Browse mods" />}</div>);
}
