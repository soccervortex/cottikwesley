"use client";
import { useState } from "react";
import Art from "./Art";
import { Download } from "./Icons";
import { fmt, mb } from "@/lib/ui";
type F = { version: string; channel: string; gameVersion: string; loader: string; size: number; downloads: number; date: string; notes?: string[] };
type Props = { slug: string; description: string; hue: number; gallery: string[]; files: F[]; changelog: F[]; comments: string[][] };
const TABS = ["Description", "Gallery", "Files", "Changelog", "Comments"];
export default function ModTabs({ slug, description, hue, gallery, files, changelog, comments }: Props) {
  const [t, setT] = useState("Description"); const [big, setBig] = useState(0);
  return (<div><div role="tablist" aria-label="Mod sections" className="flex gap-1 overflow-x-auto border-b border-line">
    {TABS.map((x) => <button key={x} role="tab" aria-selected={t === x} onClick={() => setT(x)} className={`-mb-px whitespace-nowrap border-b-2 px-4 py-3 text-sm font-medium transition ${t === x ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"}`}>{x}{x === "Comments" && <span className="ml-1.5 text-dim">{comments.length}</span>}</button>)}</div>
    <div role="tabpanel" className="pt-6">
      {t === "Description" && <div className="max-w-2xl space-y-4 leading-relaxed text-soft">{description.split("\n\n").map((p, i) => <p key={i} className="whitespace-pre-line">{p}</p>)}</div>}
      {t === "Gallery" && <div><div className="aspect-video overflow-hidden rounded-lg border border-line"><Art seed={gallery[big]} hue={hue} label={`Screenshot ${big + 1}`} /></div>
        <div className="mt-3 grid grid-cols-4 gap-3">{gallery.map((g, i) => <button key={g} onClick={() => setBig(i)} aria-label={`Show screenshot ${i + 1}`} className={`aspect-video overflow-hidden rounded-md border ${i === big ? "border-accent" : "border-line opacity-70 hover:opacity-100"}`}><Art seed={g} hue={hue} /></button>)}</div></div>}
      {t === "Files" && <div className="panel overflow-hidden"><div className="hidden grid-cols-[1.2fr_.8fr_.8fr_.8fr_.8fr_auto] gap-4 border-b border-line px-4 py-2.5 text-xs uppercase tracking-wider text-muted sm:grid"><span>Version</span><span>Game</span><span>Loader</span><span>Size</span><span>Downloads</span><span className="w-24" /></div>
        {files.map((f, i) => <div key={f.version} className="grid grid-cols-2 items-center gap-x-4 gap-y-1 border-b border-line px-4 py-3.5 text-sm last:border-0 sm:grid-cols-[1.2fr_.8fr_.8fr_.8fr_.8fr_auto]">
          <span className="flex items-center gap-2 font-medium text-ink">v{f.version}<span className={`rounded px-1.5 py-0.5 text-[11px] ${f.channel === "Release" ? "bg-dl/15 text-dl2" : "bg-accent/15 text-accent2"}`}>{f.channel}</span></span><span>{f.gameVersion}</span><span className="text-muted sm:text-soft">{f.loader}</span><span className="tnum">{mb(f.size)}</span><span className="tnum">{fmt(f.downloads)}</span>
          <a href={`/api/v1/download?slug=${slug}`} className={`${i === 0 ? "btn-dl" : "btn-ghost"} col-span-2 mt-2 sm:col-span-1 sm:mt-0 sm:w-28`}><Download />Download</a></div>)}</div>}
      {t === "Changelog" && <ol className="max-w-2xl space-y-6">{changelog.map((c) => <li key={c.version} className="border-l border-line2 pl-5"><p className="font-medium text-ink">v{c.version} <span className="ml-2 text-sm font-normal text-muted">{c.date}</span></p><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-soft">{c.notes?.map((n) => <li key={n}>{n}</li>)}</ul></li>)}</ol>}
      {t === "Comments" && <div className="max-w-2xl space-y-4"><div className="panel p-4"><label htmlFor="cm" className="sr-only">Write a comment</label><textarea id="cm" rows={3} placeholder="Share your thoughts about this mod" className="input !h-auto py-2" /><div className="mt-3 flex justify-end"><button className="btn" type="button">Post comment</button></div></div>
        {comments.map(([u, b, w]) => <div key={u} className="panel flex gap-3 p-4"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-s3 text-sm font-semibold text-ink">{u[0].toUpperCase()}</span><div><p className="text-sm"><b className="text-ink">{u}</b> <span className="ml-2 text-muted">{w}</span></p><p className="mt-1 text-sm text-soft">{b}</p></div></div>)}</div>}
    </div></div>);
}
