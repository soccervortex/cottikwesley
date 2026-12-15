"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { call } from "./api-client";

type Item = { id: number; status: string; error: string; mod: { slug: string; name: string; game: string }; version: { version: string } | null };
type Dev = { id: number; name: string; kind: string; last_seen: string | null };

/** "Send to PC" button on a mod page: queues the mod for the user's desktop client. */
export function SendToPc({ slug, loggedIn }: { slug: string; loggedIn: boolean }) {
  const r = useRouter(), [msg, setMsg] = useState("");
  async function go() {
    if (!loggedIn) return r.push(`/login?next=/mods/${slug}`);
    const res = await call("/api/v1/sync/queue", "POST", { slug });
    setMsg(res.ok ? (res.status === 201 ? "Queued. Your PC installs it at next start." : "Already in your queue.") : res.data.error || "Failed");
  }
  return (<span className="inline-flex items-center gap-2"><button type="button" onClick={go} className="btn-ghost">Send to my PC</button><span role="status" className="text-xs text-muted">{msg}</span></span>);
}

/** Library section: the sync queue and the registered desktop devices. */
export default function SyncPanel({ items, devices }: { items: Item[]; devices: Dev[] }) {
  const r = useRouter(), [name, setName] = useState(""), [token, setToken] = useState(""), [msg, setMsg] = useState("");
  const act = async (id: number, action: string) => { await call(`/api/v1/sync/queue/${id}`, "POST", { action }); r.refresh(); };
  async function add(e: React.FormEvent) {
    e.preventDefault();
    const res = await call("/api/v1/sync/devices", "POST", { name, kind: "desktop" });
    if (res.ok) { setToken(res.data.token); setName(""); setMsg(""); r.refresh(); } else setMsg(res.data.error || "Failed");
  }
  async function del(id: number) { await call(`/api/v1/sync/devices?id=${id}`, "DELETE"); r.refresh(); }
  return (<div className="grid gap-6 lg:grid-cols-2">
    <div className="panel p-4"><h3 className="text-base">Install queue</h3>
      {items.length ? <ul className="mt-3 divide-y divide-line text-sm">{items.map((i) => <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
        <span className="min-w-0"><a className="text-ink hover:underline" href={`/mods/${i.mod.slug}`}>{i.mod.name}</a> <span className="text-muted">{i.mod.game}{i.version ? ` ${i.version.version}` : ""}</span>{i.error ? <span className="block text-xs text-red-300">{i.error}</span> : null}</span>
        <span className="flex items-center gap-2"><span className="chip">{i.status}</span>
          {["queued", "delivered"].includes(i.status) ? <button className="btn-ghost !h-8" onClick={() => act(i.id, "cancel")}>Cancel</button> : null}
          {["failed", "cancelled"].includes(i.status) ? <button className="btn-ghost !h-8" onClick={() => act(i.id, "retry")}>Retry</button> : null}</span></li>)}</ul>
        : <p className="mt-2 text-sm text-muted">Nothing queued. Use "Send to my PC" on a mod page.</p>}</div>
    <div className="panel p-4"><h3 className="text-base">Desktop devices</h3>
      {devices.length ? <ul className="mt-3 divide-y divide-line text-sm">{devices.map((d) => <li key={d.id} className="flex items-center justify-between gap-2 py-2.5"><span><span className="text-ink">{d.name}</span> <span className="text-muted">{d.last_seen ? `last seen ${d.last_seen} UTC` : "never connected"}</span></span><button className="btn-ghost !h-8" onClick={() => del(d.id)}>Remove</button></li>)}</ul> : <p className="mt-2 text-sm text-muted">No device yet.</p>}
      <form onSubmit={add} className="mt-4 flex gap-2"><label htmlFor="devname" className="sr-only">Device name</label><input id="devname" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Device name, e.g. Gaming PC" maxLength={40} /><button className="btn" disabled={name.trim().length < 2}>Add</button></form>
      <p role="status" className="mt-2 text-xs text-red-300">{msg}</p>
      {token ? <div className="mt-3 rounded-md border border-line2 bg-s2 p-3 text-xs"><p className="text-ink">Copy this token into the desktop client now. It is shown only once.</p><code className="mt-1 block break-all text-accent2">{token}</code></div> : null}</div></div>);
}
