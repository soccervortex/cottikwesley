"use client";
import { useState } from "react";
import { call } from "./api-client";
const err = (m: string) => <p role="alert" className={m ? "mt-2 text-sm text-red-300" : "sr-only"}>{m}</p>;
/** Tip box: card tips (0% platform fee) via Stripe Connect and an optional PayPal link. */
export function TipBox({ creator, card, paypal }: { creator: string; card: boolean; paypal: string }) {
  const [amt, setAmt] = useState("5"), [msg, setMsg] = useState("");
  async function tip() { const r = await call("/api/v1/tips", "POST", { creator, cents: Math.round(Number(amt) * 100) }); if (r.ok && r.data.url) window.location.href = r.data.url; else setMsg(r.data.error || "Could not start the tip"); }
  if (!card && !paypal) return null;
  return (<div className="panel mt-6 max-w-md p-5"><h2 className="text-base">Support {creator}</h2><p className="mt-1 text-xs text-muted">Tips go to the creator. ModPlatform takes 0%.</p>
    {card ? <div className="mt-3 flex items-center gap-2"><span className="text-sm text-muted">EUR</span><input aria-label="Tip amount in euro" inputMode="decimal" value={amt} onChange={(e) => setAmt(e.target.value)} className="input !w-24" /><button className="btn" onClick={tip}>Tip by card</button></div> : null}
    {paypal ? <a className="btn-ghost mt-3 inline-block" rel="noopener noreferrer nofollow" href={paypal}>Tip with PayPal</a> : null}{err(msg)}</div>);
}
export function NewBounty({ games, loggedIn }: { games: { slug: string; name: string }[]; loggedIn: boolean }) {
  const [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) { e.preventDefault(); setBusy(true); setMsg(""); const r = await call("/api/v1/bounties", "POST", Object.fromEntries(new FormData(e.currentTarget))); setBusy(false); if (r.ok) window.location.href = `/bounties/${r.data.id}`; else setMsg(r.data.error || "Failed"); }
  if (!loggedIn) return <p className="panel p-5 text-sm text-muted">Log in to request a mod or an update.</p>;
  return (<form onSubmit={submit} className="panel space-y-3 p-5"><h2 className="text-base">Request a mod or update</h2>
    <select name="game" className="input" aria-label="Game">{games.map((g) => <option key={g.slug} value={g.slug}>{g.name}</option>)}</select>
    <input name="title" required minLength={5} maxLength={100} placeholder="What should be made?" className="input" /><textarea name="description" rows={3} maxLength={3000} placeholder="Details" className="input" />
    <button className="btn" disabled={busy}>Create bounty</button>{err(msg)}</form>);
}
export function BountyActions({ id, status, role, mods }: { id: number; status: string; role: "requester" | "creator" | "visitor" | "admin"; mods: { slug: string; name: string }[] }) {
  const [msg, setMsg] = useState(""), [cents, setCents] = useState("10"), [mod, setMod] = useState(mods[0]?.slug ?? "");
  async function act(action: string, extra: object = {}) { const r = await call(`/api/v1/bounties/${id}`, "POST", { action, ...extra }); if (r.ok && r.data.url) window.location.href = r.data.url; else if (r.ok) { if (r.data.pending) setMsg(r.data.pending); else window.location.reload(); } else setMsg(r.data.error || "Failed"); }
  return (<div className="space-y-3">
    {["open", "claimed"].includes(status) ? <div className="flex items-center gap-2"><span className="text-sm text-muted">EUR</span><input aria-label="Pledge in euro" value={cents} onChange={(e) => setCents(e.target.value)} className="input !w-24" inputMode="decimal" /><button className="btn" onClick={() => act("pledge", { cents: Math.round(Number(cents) * 100) })}>Pledge</button></div> : null}
    {status === "open" && role !== "requester" ? <button className="btn-ghost" onClick={() => act("claim")}>I will build this</button> : null}
    {status === "claimed" && role === "creator" ? <div className="flex gap-2"><select value={mod} onChange={(e) => setMod(e.target.value)} className="input" aria-label="Your mod">{mods.map((m) => <option key={m.slug} value={m.slug}>{m.name}</option>)}</select><button className="btn" disabled={!mod} onClick={() => act("deliver", { mod })}>Mark delivered</button></div> : null}
    {status === "delivered" && (role === "requester" || role === "admin") ? <div className="flex gap-2"><button className="btn" onClick={() => act("accept")}>Accept and pay out</button><button className="btn-ghost" onClick={() => act("reject")}>Not done yet</button></div> : null}
    {["open", "claimed"].includes(status) && (role === "requester" || role === "admin") ? <button className="btn-ghost" onClick={() => act("cancel")}>Cancel and refund</button> : null}{err(msg)}</div>);
}
