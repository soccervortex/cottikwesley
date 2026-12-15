"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { call } from "./api-client";
export default function AuthForm({ mode, next }: { mode: "login" | "register"; next: string }) {
  const r = useRouter(); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setErr("");
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const res = await call(`/api/v1/auth/${mode}`, "POST", f);
    if (!res.ok) { setErr(res.data.error || "Something went wrong"); setBusy(false); return; }
    r.push(next.startsWith("/") && !next.startsWith("//") ? next : "/"); r.refresh();
  }
  const reg = mode === "register";
  return (<form onSubmit={submit} className="panel space-y-4 p-6" noValidate>
    {reg ? <><div><label htmlFor="username" className="mb-1.5 block text-sm font-medium text-ink">Username</label><input id="username" name="username" required autoComplete="username" className="input" /></div>
      <div><label htmlFor="email" className="mb-1.5 block text-sm font-medium text-ink">Email</label><input id="email" name="email" type="email" required autoComplete="email" className="input" /></div></>
      : <div><label htmlFor="identifier" className="mb-1.5 block text-sm font-medium text-ink">Username or email</label><input id="identifier" name="identifier" required autoComplete="username" className="input" /></div>}
    <div><label htmlFor="password" className="mb-1.5 block text-sm font-medium text-ink">Password</label><input id="password" name="password" type="password" required minLength={reg ? 8 : undefined} autoComplete={reg ? "new-password" : "current-password"} className="input" />{reg ? <p className="mt-1 text-xs text-muted">At least 8 characters.</p> : null}</div>
    <p role="alert" className={err ? "rounded-md border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300" : "sr-only"}>{err}</p>
    <button className="btn w-full" disabled={busy}>{busy ? "One moment..." : reg ? "Create account" : "Log in"}</button></form>);
}
