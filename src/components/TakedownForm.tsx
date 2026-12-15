"use client";
import { useState } from "react";
import { call } from "./api-client";
const lab = "mb-1.5 block text-sm font-medium text-ink";
export default function TakedownForm() {
  const [err, setErr] = useState(""), [ok, setOk] = useState(""), [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setErr("");
    const fd = new FormData(e.currentTarget), o = Object.fromEntries(fd) as Record<string, unknown>;
    o.goodFaith = fd.get("goodFaith") === "on"; o.accurate = fd.get("accurate") === "on";
    const r = await call("/api/v1/takedown", "POST", o); setBusy(false);
    if (r.ok) setOk(`Thank you. Your request was received (reference ${r.data.id ?? ""}). We reply by email.`); else setErr(r.data.error || "Something went wrong");
  }
  if (ok) return <p role="status" className="panel p-5 text-sm text-dl2">{ok}</p>;
  return (<form onSubmit={submit} className="panel space-y-4 p-6" noValidate>
    <div className="grid gap-4 sm:grid-cols-2"><div><label htmlFor="name" className={lab}>Your name</label><input id="name" name="name" required className="input" autoComplete="name" /></div>
      <div><label htmlFor="email" className={lab}>Your email</label><input id="email" name="email" type="email" required className="input" autoComplete="email" /></div></div>
    <div><label htmlFor="kind" className={lab}>Type of request</label><select id="kind" name="kind" className="input"><option value="copyright">Copyright (DMCA) takedown</option><option value="other">Other abuse or legal issue</option></select></div>
    <div><label htmlFor="url" className={lab}>Address of the page on ModPlatform</label><input id="url" name="url" type="url" required className="input" placeholder="https://modplatform.stratahost.xyz/mods/..." /></div>
    <div><label htmlFor="details" className={lab}>Describe the work and why you object</label><textarea id="details" name="details" rows={6} required className="input !h-auto py-2" /></div>
    <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
    <label className="flex items-start gap-3 text-sm text-soft"><input type="checkbox" name="goodFaith" className="mt-1" />I believe in good faith that this use is not authorized by the copyright owner, its agent or the law.</label>
    <label className="flex items-start gap-3 text-sm text-soft"><input type="checkbox" name="accurate" className="mt-1" />The information in this notice is accurate, and I am the owner or authorized to act for the owner (typing my name above acts as my signature).</label>
    <p role="alert" className={err ? "rounded-md border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300" : "sr-only"}>{err}</p>
    <button className="btn" disabled={busy}>{busy ? "Sending..." : "Send request"}</button></form>);
}
