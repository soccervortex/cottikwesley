import { notFound } from "next/navigation";
import ModCard from "@/components/ModCard";
import { creatorBy } from "@/lib/data";
import { db } from "@/lib/store";
import { fmt } from "@/lib/ui";
export const dynamic = "force-dynamic";
export default function Creator({ params }: { params: { name: string } }) {
  const list = db.mods.filter((m) => m.status === "approved" && m.author === params.name);
  const c = creatorBy(params.name);
  if (!c && !list.length) notFound();
  const dl = list.reduce((a, m) => a + m.downloads, 0), games = [...new Set(list.map((m) => m.game))];
  const hue = c?.hue ?? 250;
  return (<div><div className="h-32 border-b border-line sm:h-44" style={{ background: `linear-gradient(120deg, hsl(${hue} 45% 18%), hsl(${(hue + 50) % 360} 40% 7%))` }} />
    <div className="wrap"><div className="-mt-10 flex flex-col gap-5 sm:flex-row sm:items-end"><span className="grid h-24 w-24 place-items-center rounded-2xl border-4 border-bg text-4xl font-semibold text-ink" style={{ background: `hsl(${hue} 40% 30%)` }}>{params.name[0].toUpperCase()}</span>
      <div className="flex-1 pb-1"><h1 className="text-3xl">{params.name}</h1><p className="mt-1 max-w-xl text-muted">{c?.bio ?? "Mod creator."}</p></div><button type="button" className="btn sm:mb-2">Follow</button></div>
      <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">{[["Mods", String(list.length)], ["Downloads", fmt(dl)], ["Games", String(games.length)], ["Joined", c?.joined ?? "2024"]].map(([k, v]) => <div key={k} className="panel p-4"><dt className="text-xs text-muted">{k}</dt><dd className="mt-1 text-xl font-semibold text-ink tnum">{v}</dd></div>)}</dl>
      <section className="mt-12" aria-labelledby="cm"><h2 id="cm" className="h2 mb-5">Mods by {params.name}</h2>{list.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{list.map((m) => <ModCard key={m.id} m={m} />)}</div> : <p className="text-muted">No public mods yet.</p>}</section></div></div>);
}
