"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { call } from "./api-client";
const lab = "mb-1.5 block text-sm font-medium text-ink";
const Msg = ({ err, ok }: { err: string; ok?: string }) => <>{ok ? <p role="status" className="rounded-md border border-dl/40 bg-dl/10 p-3 text-sm text-dl2">{ok}</p> : null}<p role="alert" className={err ? "rounded-md border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300" : "sr-only"}>{err}</p></>;

export function ForgotForm() {
  const [err, setErr] = useState(""), [ok, setOk] = useState(""), [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setErr("");
    const res = await call("/api/v1/auth/forgot", "POST", Object.fromEntries(new FormData(e.currentTarget)));
    setBusy(false);
    if (!res.ok) return setErr(res.data.error || "Something went wrong");
    setOk("If an account exists for that email, a reset link is on its way. It works for one hour.");
  }
  return (<form onSubmit={submit} className="panel space-y-4 p-6" noValidate>
    <div><label htmlFor="email" className={lab}>Email</label><input id="email" name="email" type="email" required autoComplete="email" className="input" /></div>
    <Msg err={err} ok={ok} /><button className="btn w-full" disabled={busy}>{busy ? "Sending..." : "Send reset link"}</button></form>);
}

export function ResetForm({ token }: { token: string }) {
  const [err, setErr] = useState(""), [done, setDone] = useState(false), [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setErr("");
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (f.password !== f.again) { setBusy(false); return setErr("The two passwords do not match."); }
    const res = await call("/api/v1/auth/reset", "POST", { token, password: f.password });
    setBusy(false);
    if (!res.ok) return setErr(res.data.error || "Something went wrong");
    setDone(true);
  }
  if (done) return <div className="panel space-y-4 p-6"><Msg err="" ok="Your password was changed. Other devices were logged out." /><Link className="btn w-full" href="/login">Log in</Link></div>;
  return (<form onSubmit={submit} className="panel space-y-4 p-6" noValidate>
    <div><label htmlFor="password" className={lab}>New password</label><input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" className="input" /></div>
    <div><label htmlFor="again" className={lab}>Repeat password</label><input id="again" name="again" type="password" required minLength={8} autoComplete="new-password" className="input" /></div>
    <Msg err={err} /><button className="btn w-full" disabled={busy || !token}>{busy ? "Saving..." : "Change password"}</button></form>);
}

/** Confirms on a button press or automatically once, using POST so link previews cannot burn the token. */
export function VerifyBox({ token }: { token: string }) {
  const [state, setState] = useState<"idle" | "busy" | "ok" | "err">(token ? "busy" : "err"), [err, setErr] = useState(token ? "" : "This confirmation link is incomplete.");
  const ran = useRef(false);
  useEffect(() => { if (!token || ran.current) return; ran.current = true; call("/api/v1/auth/verify", "POST", { token }).then((r) => { if (r.ok) setState("ok"); else { setErr(r.data.error || "Could not confirm."); setState("err"); } }); }, [token]);
  return (<div className="panel space-y-4 p-6">{state === "busy" ? <p className="text-muted">Confirming...</p> : null}{state === "ok" ? <Msg err="" ok="Your email is confirmed. Thank you." /> : null}{state === "err" ? <Msg err={err} /> : null}<Link className="btn-ghost" href="/">Back to the site</Link></div>);
}

export function ResendVerification() {
  const [msg, setMsg] = useState("");
  return (<span><button type="button" className="text-accent2 underline" onClick={async () => { const r = await call("/api/v1/auth/resend"); setMsg(r.ok ? "Sent (check the inbox)." : r.data.error || "Failed"); }}>Send the confirmation email again</button> <span role="status" className="text-muted">{msg}</span></span>);
}
