import type { Metadata } from "next";
import { redirect } from "next/navigation";
import ModCard from "@/components/ModCard";
import { Empty } from "@/components/Bits";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { searchMods } from "@/lib/queries";
export const metadata: Metadata = { title: "My library", robots: { index: false } };
export const dynamic = "force-dynamic";
const ids = (t: string, uid: number) => (db().prepare(`SELECT mod_id FROM ${t} WHERE user_id=? ORDER BY created_at DESC`).all(uid) as { mod_id: number }[]).map((r) => r.mod_id);
export default function Library() {
  const u = getUser(); if (!u) redirect("/login?next=/library");
  const fav = searchMods({ ids: ids("favorites", u.id), per: 100 }).rows, fol = searchMods({ ids: ids("follows", u.id), per: 100 }).rows;
  return (<div className="wrap py-10"><h1 className="text-3xl">My library</h1>
    <h2 className="h2 mb-4 mt-8">Favorites</h2>{fav.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{fav.map((m) => <ModCard key={m.id} m={m} />)}</div> : <Empty title="No favorites yet" text="Tap the heart on a mod to keep it here." href="/mods" cta="Browse mods" />}
    <h2 className="h2 mb-4 mt-10">Following</h2>{fol.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{fol.map((m) => <ModCard key={m.id} m={m} />)}</div> : <Empty title="Not following anything" text="Follow a mod to keep an eye on new versions." href="/mods" cta="Browse mods" />}</div>);
}
