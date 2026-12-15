import Link from "next/link";
import ModCard from "@/components/ModCard";
import Filters from "@/components/Filters";
import { searchMods } from "@/lib/store";
import { CATEGORIES } from "@/lib/types";
import { GAME_LIST, extras } from "@/lib/data";
export const dynamic = "force-dynamic";
export const metadata = { title: "Browse mods | ModPlatform" };
type P = { q?: string; category?: string; game?: string; sort?: string; version?: string; loader?: string; page?: string };
const SORTS = [["popular", "Most downloaded"], ["new", "Recently updated"], ["name", "A to Z"]];
const PER = 12;
export default function Mods({ searchParams: sp }: { searchParams: P }) {
  const sort = sp.sort || "popular";
  let list = [...searchMods(sp.q, sp.category, sp.game)];
  if (sp.version) list = list.filter((m) => extras(m).gameVersions.includes(sp.version!));
  if (sp.loader) list = list.filter((m) => extras(m).loader === sp.loader);
  if (sort === "popular") list.sort((a, b) => b.downloads - a.downloads);
  else if (sort === "new") list.sort((a, b) => (b.updated ?? "").localeCompare(a.updated ?? ""));
  else list.sort((a, b) => a.name.localeCompare(b.name));
  const page = Math.max(1, Number(sp.page) || 1), pages = Math.max(1, Math.ceil(list.length / PER));
  const href = (o: Partial<P>) => { const u = new URLSearchParams(); const n = { ...sp, ...o } as Record<string, string | undefined>; for (const k in n) if (n[k]) u.set(k, n[k]!); return `/mods?${u}`; };
  const gm = GAME_LIST.find((g) => g.name.toLowerCase() === (sp.game || "").toLowerCase());
  const versions = [...new Set((gm ? [gm] : GAME_LIST).flatMap((g) => g.versions))], loaders = [...new Set((gm ? [gm] : GAME_LIST).flatMap((g) => g.loaders))];
  const active = [sp.game, sp.category, sp.version, sp.loader].filter(Boolean) as string[];
  return (<div className="wrap py-8"><div className="mb-6"><p className="eyebrow">Browse</p><h1 className="mt-1 text-2xl sm:text-3xl">{sp.q ? `Results for “${sp.q}”` : gm ? `${gm.name} mods` : "All mods"}</h1></div>
    <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
      <aside className="lg:sticky lg:top-20 lg:self-start"><Filters v={{ game: sp.game || "", q: sp.q || "", category: sp.category || "", version: sp.version || "", loader: sp.loader || "", sort }} games={GAME_LIST.map((g) => g.name)} cats={[...CATEGORIES]} versions={versions} loaders={loaders} /></aside>
      <section aria-label="Results"><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted tnum">{list.length} mods{active.length > 0 && <> · {active.map((a) => <span key={a} className="chip ml-1">{a}</span>)}</>}</p>
        <div className="flex gap-1.5 overflow-x-auto" role="group" aria-label="Sort">{SORTS.map(([k, l]) => <Link key={k} href={href({ sort: k, page: undefined })} aria-current={sort === k} className={`chip whitespace-nowrap ${sort === k ? "!border-accent !bg-accent/15 !text-ink" : ""}`}>{l}</Link>)}</div></div>
        {list.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{list.slice((page - 1) * PER, page * PER).map((m) => <ModCard key={m.id} m={m} />)}</div>
          : <div className="panel p-12 text-center"><p className="text-lg font-semibold text-ink">No mods found</p><p className="mt-1 text-muted">Try another search or clear the filters.</p><Link href="/mods" className="btn mt-5">Clear filters</Link></div>}
        {pages > 1 && <nav aria-label="Pages" className="mt-8 flex justify-center gap-1.5">{Array.from({ length: pages }, (_, i) => <Link key={i} href={href({ page: String(i + 1) })} aria-current={page === i + 1} className={`chip !px-3.5 !py-1.5 ${page === i + 1 ? "!border-accent !bg-accent/15 !text-ink" : ""}`}>{i + 1}</Link>)}</nav>}</section></div></div>);
}
