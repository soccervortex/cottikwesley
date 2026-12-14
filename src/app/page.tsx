import Link from "next/link";
import ModCard from "@/components/ModCard";
import { db } from "@/lib/store";
import { CATEGORIES } from "@/lib/types";
export const dynamic = "force-dynamic";
export default function Home() {
  const top = [...db.mods].sort((a, b) => b.downloads - a.downloads).slice(0, 6);
  return (<div className="space-y-8">
    <section className="rounded-xl bg-gradient-to-r from-panel2 to-panel p-10"><h1 className="text-4xl font-bold text-white">Discover mods for your games</h1>
      <form action="/mods" className="mt-6 flex gap-2"><input name="q" placeholder="Search mods…" className="w-full max-w-md rounded bg-black/40 p-3 outline-none" /><button className="btn">Search</button></form></section>
    <section className="flex flex-wrap gap-2">{CATEGORIES.map((c) => <Link key={c} href={`/mods?category=${c}`} className="rounded-full bg-panel px-4 py-1 text-sm hover:bg-panel2">{c}</Link>)}</section>
    <section><h2 className="mb-3 text-xl font-semibold text-white">Popular</h2><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{top.map((m) => <ModCard key={m.id} m={m} />)}</div></section></div>);
}
