"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { call } from "./api-client";
import type { Choice } from "@/lib/art-sources";

export default function GameArtUpload({ slug, name }: { slug: string; name: string }) {
  const r = useRouter(), [msg, setMsg] = useState(""), [choices, setChoices] = useState<Choice[] | null>(null);
  async function find() {
    setMsg("Searching...");
    const res = await fetch(`/api/v1/games/art?find=1&slug=${slug}`), data = await res.json().catch(() => ({}));
    if (!res.ok) return setMsg(data.error || "Search failed");
    setChoices(data.choices); setMsg(data.choices.length ? "" : "No images found");
  }
  async function pick(c: Choice) {
    setMsg("Saving...");
    const res = await call("/api/v1/games/art", "PUT", { slug, url: c.url, source: c.source });
    if (!res.ok) return setMsg(res.data.error || "Could not save");
    setChoices(null); setMsg("Saved"); r.refresh();
  }
  async function send(file?: File) {
    if (!file) return;
    setMsg("Uploading...");
    const res = await fetch(`/api/v1/games/art?slug=${slug}`, { method: "POST", headers: { "Content-Type": file.type }, body: file });
    setMsg(res.ok ? "Saved" : (await res.json().catch(() => ({}))).error || "Upload failed");
    if (res.ok) r.refresh();
  }
  return (<><span className="flex flex-wrap items-center gap-3"><button type="button" className="btn-ghost" onClick={find}>Find images</button><input type="file" accept="image/png,image/jpeg,image/webp" aria-label={`Image for ${name}`} onChange={(e) => send(e.target.files?.[0])} className="text-sm text-muted file:mr-3 file:rounded-md file:border file:border-line2 file:bg-s2 file:px-3 file:py-1.5 file:text-ink" /><span role="status" className="text-sm text-muted">{msg}</span></span>
    {choices?.length ? <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-4">{choices.map((c) => <button key={c.url} type="button" onClick={() => pick(c)} className="rounded-md border border-line p-2 text-xs text-muted hover:border-accent">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={c.url} alt={`${name}, ${c.source}`} loading="lazy" className="h-28 w-full object-contain" />{c.source}</button>)}</div> : null}</>);
}
