"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { call } from "./api-client";

export function ClaimButton({ slug, loggedIn }: { slug: string; loggedIn: boolean }) {
  const r = useRouter(); const [open, setOpen] = useState(false); const [id, setId] = useState(0); const [code, setCode] = useState(""); const [msg, setMsg] = useState("");
  async function start() {
    if (!loggedIn) return r.push(`/login?next=/mods/${slug}`);
    const res = await call("/api/v1/claims", "POST", { slug });
    if (res.ok) { setId(res.data.id); setCode(res.data.code); setOpen(true); } else setMsg(res.data.error || "Failed");
  }
  async function verify(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const proof = String(new FormData(e.currentTarget).get("proof") || "");
    const res = await call(`/api/v1/claims/${id}`, "POST", { action: "verify", proof }); setMsg(res.ok ? res.data.message : res.data.error || "Failed");
  }
  return (<div className="text-xs">{!open ? <button className="text-muted underline hover:text-ink" onClick={start}>Is this your mod? Claim it</button> :
    <form onSubmit={verify} className="panel space-y-2 p-3"><p className="text-muted">Add this code to the description of your original page (or README), then press Verify:</p><code className="block select-all break-all rounded bg-black/30 p-2">{code}</code>
      <input name="proof" className="input w-full" placeholder="Only for Steam, Thunderstore and similar: where did you put the code?" /><button className="btn">Verify</button></form>}
    <p role="status" className="mt-1 text-muted">{msg}</p></div>);
}

export function ClaimDecision({ id }: { id: number }) {
  const r = useRouter(); const [msg, setMsg] = useState("");
  async function go(action: "approve" | "reject") { const res = await call(`/api/v1/claims/${id}`, "POST", { action }); if (res.ok) r.refresh(); else setMsg(res.data.error || "Failed"); }
  return (<span className="mt-2 flex gap-2"><button className="btn" onClick={() => go("approve")}>Approve</button><button className="btn-ghost" onClick={() => go("reject")}>Reject</button><span role="status" className="text-xs text-red-300">{msg}</span></span>);
}
