import Link from "next/link";
import { Mod } from "@/lib/types";
export default function ModCard({ m }: { m: Mod }) {
  return (<Link href={`/mods/${m.slug}`} className="card block"><div className="mb-3 h-24 rounded bg-panel2/50" />
    <h3 className="font-semibold text-white">{m.name}</h3><p className="text-sm text-slate-400">{m.summary}</p>
    <p className="mt-2 text-xs text-accent">{m.category} · {m.game} · {m.downloads.toLocaleString()} downloads</p></Link>);
}
