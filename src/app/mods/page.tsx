import Link from "next/link";
import ModCard from "@/components/ModCard";
import { searchMods } from "@/lib/store";
import { CATEGORIES } from "@/lib/types";
export const dynamic = "force-dynamic";
export default function Mods({ searchParams }: { searchParams: { q?: string; category?: string } }) {
  const list = searchMods(searchParams.q, searchParams.category);
  return (<div className="grid gap-6 md:grid-cols-[200px_1fr]">
    <aside className="space-y-1"><Link href="/mods" className="block text-accent">All</Link>{CATEGORIES.map((c) => <Link key={c} href={`/mods?category=${c}`} className="block hover:text-white">{c}</Link>)}</aside>
    <div><form className="mb-4 flex gap-2"><input name="q" defaultValue={searchParams.q} placeholder="Search…" className="w-full rounded bg-panel p-2" /><button className="btn">Go</button></form>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{list.map((m) => <ModCard key={m.id} m={m} />)}</div>{!list.length && <p>No mods found.</p>}</div></div>);
}
