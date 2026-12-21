"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { call } from "./api-client";
import type { Found } from "@/lib/game-catalog";

export default function AddGame() {
  const r = useRouter();
  const [q, setQ] = useState(""), [list, setList] = useState<Found[] | null>(null), [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  async function search(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(""); setList(null);
    const res = await fetch(`/api/v1/games/add?q=${encodeURIComponent(q)}`), data = await res.json().catch(() => ({}));
    setBusy(false); if (!res.ok) return setMsg(data.error || "Search failed");
    setList(data.results);
  }
  async function add(g: Found) {
    setBusy(true); setMsg("");
    const res = await call("/api/v1/games/add", "POST", { source: g.source, id: g.id });
    setBusy(false); if (!res.ok) return setMsg(res.data.error || "Could not add the game");
    if (res.data.status === "approved") { r.push(`/games/${res.data.slug}`); return r.refresh(); }
    setList(null); setMsg(res.data.existed ? `${g.name} has already been suggested and is waiting for approval.` : `Thanks. ${g.name} appears once a moderator approves it.`);
  }
  return (<section className="panel mt-10 p-5">
    <h2 className="text-lg">Missing a game?</h2><p className="mt-1 text-sm text-muted">Search and pick it from the list, so it is spelled right and only added once.</p>
    <form onSubmit={search} className="mt-4 flex gap-2"><input value={q} onChange={(e) => setQ(e.target.value)} className="input" placeholder="Name of the game" aria-label="Name of the game" /><button className="btn shrink-0" disabled={busy || q.trim().length < 2}>Search</button></form>
    {list && <ul className="mt-4 divide-y divide-line text-sm">{list.length ? list.map((g) => <li key={g.source + g.id} className="flex items-center justify-between gap-3 py-2"><span><span className="text-ink">{g.name}</span> <span className="text-muted">{g.note}</span></span><button type="button" className="btn-ghost shrink-0" disabled={busy} onClick={() => add(g)}>Add</button></li>) : <li className="py-2 text-muted">No game found with that name.</li>}</ul>}
    <p role="status" className="mt-3 text-sm text-muted">{busy ? "One moment..." : msg}</p></section>);
}
