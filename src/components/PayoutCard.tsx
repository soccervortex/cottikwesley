"use client";
import { useEffect, useState } from "react";
import { call } from "./api-client";
type S = { enabled: boolean; started?: boolean; ready?: boolean; payouts?: { period: string; cents: number; status: string }[] };
export function PayoutCard({ enabled }: { enabled: boolean }) {
  const [s, setS] = useState<S | null>(null), [err, setErr] = useState("");
  useEffect(() => { if (enabled) call("/api/v1/connect", "GET").then((r) => setS(r.data)); }, [enabled]);
  async function start() { const r = await call("/api/v1/connect", "POST", {}); if (r.ok && r.data.url) window.location.href = r.data.url; else setErr(r.data.error || "Could not start onboarding"); }
  return (<section className="panel mt-8 p-5"><h2 className="text-base">Payouts</h2>
    {!enabled ? <><p className="mt-2 text-sm text-muted">Payout account setup is not enabled on this deployment yet. Ask the operator to configure Stripe Connect.</p><p className="mt-2 text-xs text-dim">Once enabled, Stripe will collect your identity and bank details securely.</p></> : !s ? <p className="mt-2 text-sm text-muted">Loading...</p> : <>
      <p className="mt-2 text-sm text-muted">{s.ready ? "Your payout account is connected." : s.started ? "Finish setting up your payout account to receive money." : "Connect a bank account through Stripe to receive payouts."}</p>
      {!s.ready ? <button className="btn mt-3" onClick={start}>{s.started ? "Continue setup" : "Set up payouts"}</button> : null}
      {s.payouts?.length ? <ul className="mt-3 divide-y divide-line text-sm">{s.payouts.map((p) => <li key={p.period} className="flex justify-between py-2"><span>{p.period}</span><span className="tnum">EUR {(p.cents / 100).toFixed(2)} ({p.status})</span></li>)}</ul> : null}</>}
    <p role="alert" className={err ? "mt-3 text-sm text-red-300" : "sr-only"}>{err}</p></section>);
}
