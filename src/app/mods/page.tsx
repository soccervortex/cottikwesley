import Link from "next/link";
import ModCard from "@/components/ModCard";
import { searchMods } from "@/lib/store";
import { CATEGORIES } from "@/lib/types";
import { GAMES } from "@/lib/ui";
export const dynamic = "force-dynamic";
type P = { q?: string; category?: string; game?: string; sort?: string };
const SORTS = [["popular", "Popular"], ["new", "Newest"], ["name", "A to Z"]];
export default function Mods({ searchParams: sp }: { searchParams: P }) {
  const sort = sp.sort || "popular";
  const list = [...searchMods(sp.q, sp.category, sp.game)];
  if (sort === "popular") list.sort((a, b) => b.downloads - a.downloads);
  else if (sort === "new") list.reverse();
  else list.sort((a, b) => a.name.localeCompare(b.name));
  const href = (o: P) => { const u = new URLSearchParams(); const n = { ...sp, ...o } as Record<string, string | undefined>; for (const k in n) if (n[k]) u.set(k, n[k]!); return `/mods?${u}`; };
  const Group = ({ title, k, items }: { title: string; k: keyof P; items: readonly string[] }) => (<div><h3 className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted">{title}</h3><div className="flex flex-wrap gap-2 md:flex-col md:gap-1">
    <Link href={href({ [k]: undefined })} className={`chip ${!sp[k] ? "chip-on" : ""}`}>All</Link>
    {items.map((c) => <Link key={c} href={href({ [k]: c })} aria-current={sp[k] === c} className={`chip ${sp[k]?.toLowerCase() === c.toLowerCase() ? "chip-on" : ""}`}>{c}</Link>)}</div></div>);
  return (<div className="grid gap-8 md:grid-cols-[210px_1fr]">
    <aside className="space-y-6 md:sticky md:top-24 md:self-start" aria-label="Filters"><Group title="Category" k="category" items={CATEGORIES} /><Group title="Game" k="game" items={GAMES} /></aside>
    <div><div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h1 className="font-display text-2xl font-bold text-white">{sp.q ? `Results for “${sp.q}”` : "Browse mods"} <span className="text-base font-normal text-muted">({list.length})</span></h1>
      <div className="flex gap-2" role="group" aria-label="Sort">{SORTS.map(([k, l]) => <Link key={k} href={href({ sort: k })} className={`chip ${sort === k ? "chip-on" : ""}`}>{l}</Link>)}</div></div>
      {list.length ? <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{list.map((m) => <ModCard key={m.id} m={m} />)}</div>
        : <div className="rounded-2xl border border-dashed border-line p-14 text-center"><p className="font-display text-xl font-bold text-white">No mods found</p><p className="mt-1 text-muted">Try another search or clear the filters.</p><Link href="/mods" className="btn mt-5">Clear filters</Link></div>}</div></div>);
}
