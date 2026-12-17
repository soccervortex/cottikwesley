"use client";
import { useState } from "react";
import { call } from "./api-client";
export function PlusCheckout({ enabled, loggedIn, isPlus }: { enabled: boolean; loggedIn: boolean; isPlus: boolean }) {
  const [msg, setMsg] = useState("");
  if (isPlus) return <p className="rounded-md border border-dl/40 bg-dl/10 p-3 text-sm text-dl2">You are a Plus member. Thank you for supporting creators.</p>;
  if (!enabled) return <p className="rounded-md border border-line bg-s2 p-3 text-sm text-muted">Plus is not open yet, so there is nothing to buy today. Leave your email below and we will tell you the day it opens.</p>;
  return (<div><button className="btn w-full" onClick={async () => { if (!loggedIn) return (location.href = "/login?next=/premium"); const r = await call("/api/v1/subscribe"); if (r.ok && r.data.url) location.href = r.data.url; else setMsg(r.data.error || "Failed"); }}>Get Plus</button>
    <p role="alert" className="mt-2 text-xs text-red-300">{msg}</p></div>);
}
export function Waitlist() {
  const [msg, setMsg] = useState(""); const [ok, setOk] = useState(false);
  return (<form onSubmit={async (e) => { e.preventDefault(); const r = await call("/api/v1/waitlist", "POST", { email: new FormData(e.currentTarget).get("email") }); setOk(r.ok); setMsg(r.ok ? "You are on the list." : r.data.error || "Failed"); }} className="flex flex-col gap-2 sm:flex-row">
    <label htmlFor="wl" className="sr-only">Email</label><input id="wl" name="email" type="email" required placeholder="you@example.com" className="input" /><button className="btn shrink-0">Notify me</button><p role="status" className={`self-center text-sm ${ok ? "text-dl2" : "text-red-300"}`}>{msg}</p></form>);
}
export function EarningsCalc() {
  const [dl, setDl] = useState(50000), [subs, setSubs] = useState(2000);
  const pool = subs * 29 * 0.7, share = Math.min(1, dl / (subs * 40 || 1)), est = pool * share;
  return (<div className="panel space-y-5 p-5"><div><label htmlFor="cdl" className="mb-1.5 flex justify-between text-sm text-ink"><span>Your monthly downloads</span><span className="tnum">{dl.toLocaleString("en")}</span></label><input id="cdl" type="range" min={1000} max={500000} step={1000} value={dl} onChange={(e) => setDl(+e.target.value)} className="w-full accent-[#6d78e0]" /></div>
    <div><label htmlFor="csub" className="mb-1.5 flex justify-between text-sm text-ink"><span>Plus members on the platform</span><span className="tnum">{subs.toLocaleString("en")}</span></label><input id="csub" type="range" min={100} max={50000} step={100} value={subs} onChange={(e) => setSubs(+e.target.value)} className="w-full accent-[#6d78e0]" /></div>
    <p className="text-sm text-muted">Illustrative estimate (70% of €29 per member, split by download share, assuming 40 downloads per member each month): <span className="text-lg font-semibold text-ink tnum">€{est.toFixed(0)}</span> per month. Real payouts depend on actual Plus revenue and download share.</p></div>);
}
