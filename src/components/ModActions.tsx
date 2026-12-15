"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { call } from "./api-client";
import { Bell, Flag, Heart, Star } from "./Icons";

export function FollowButtons({ slug, loggedIn, following, favorited, followers, favorites }: { slug: string; loggedIn: boolean; following: boolean; favorited: boolean; followers: number; favorites: number }) {
  const r = useRouter(); const [s, setS] = useState({ following, favorited, followers, favorites }); const [msg, setMsg] = useState("");
  async function toggle(action: "follow" | "favorite") {
    if (!loggedIn) return r.push(`/login?next=/mods/${slug}`);
    const key = action === "follow" ? "following" : "favorited", cnt = action === "follow" ? "followers" : "favorites", on = !s[key];
    setS({ ...s, [key]: on, [cnt]: s[cnt] + (on ? 1 : -1) });
    const res = await call(`/api/v1/mods/${slug}/interact`, "POST", { action, on });
    if (!res.ok) { setS(s); setMsg(res.data.error || "Failed"); } else { setS((p) => ({ ...p, [cnt]: res.data.count })); setMsg(""); }
  }
  return (<div className="flex flex-wrap items-center gap-2">
    <button onClick={() => toggle("follow")} aria-pressed={s.following} className={s.following ? "btn" : "btn-ghost"}><Bell c="h-4 w-4" />{s.following ? "Following" : "Follow"} <span className="tnum opacity-70">{s.followers}</span></button>
    <button onClick={() => toggle("favorite")} aria-pressed={s.favorited} className="btn-ghost" aria-label={s.favorited ? "Remove from favorites" : "Add to favorites"}><Heart c={`h-4 w-4 ${s.favorited ? "text-red-400" : ""}`} fill={s.favorited} /><span className="tnum">{s.favorites}</span></button>
    <span role="status" className="text-xs text-red-300">{msg}</span></div>);
}

export function RateStars({ slug, loggedIn, mine, avg, count }: { slug: string; loggedIn: boolean; mine: number; avg: number; count: number }) {
  const r = useRouter(); const [m, setM] = useState(mine); const [a, setA] = useState({ avg, count });
  async function rate(n: number) {
    if (!loggedIn) return r.push(`/login?next=/mods/${slug}`);
    const v = n === m ? 0 : n; setM(v);
    const res = await call(`/api/v1/mods/${slug}/interact`, "POST", { action: "rate", stars: v });
    if (res.ok) setA({ avg: res.data.rating, count: res.data.count });
  }
  return (<div className="flex items-center gap-2"><div role="group" aria-label="Rate this mod" className="flex">{[1, 2, 3, 4, 5].map((n) => <button key={n} onClick={() => rate(n)} aria-label={`${n} star${n > 1 ? "s" : ""}`} aria-pressed={m >= n} className={`p-1 ${m >= n ? "text-amber-300" : "text-dim hover:text-soft"}`}><Star c="h-5 w-5" /></button>)}</div>
    <span className="text-sm text-muted tnum">{a.count ? `${a.avg.toFixed(1)} (${a.count})` : "No ratings yet"}</span></div>);
}

export function ReportButton({ type, id, loggedIn }: { type: "mod" | "comment"; id: number; loggedIn: boolean }) {
  const r = useRouter(); const [open, setOpen] = useState(false); const [msg, setMsg] = useState(""); const [ok, setOk] = useState(false);
  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const res = await call("/api/v1/reports", "POST", { type, id, ...f });
    setOk(res.ok); setMsg(res.ok ? "Thanks. Our moderators will take a look." : res.data.error || "Failed");
  }
  if (!open) return <button className="inline-flex items-center gap-1 text-xs text-muted hover:text-ink" onClick={() => (loggedIn ? setOpen(true) : r.push("/login"))}><Flag c="h-3.5 w-3.5" />Report</button>;
  return (<form onSubmit={send} className="panel mt-2 space-y-3 p-4" aria-label="Report form">
    <label className="block text-sm text-ink">Reason<select name="reason" required className="input mt-1.5" defaultValue=""><option value="" disabled>Choose a reason</option>{["malware", "stolen", "illegal", "spam", "abuse", "other"].map((x) => <option key={x} value={x}>{x[0].toUpperCase() + x.slice(1)}</option>)}</select></label>
    <label className="block text-sm text-ink">Details (optional)<textarea name="details" rows={2} maxLength={1000} className="input mt-1.5 !h-auto py-2" /></label>
    <p role="status" className={ok ? "text-sm text-dl2" : "text-sm text-red-300"}>{msg}</p>
    <div className="flex gap-2"><button className="btn" disabled={ok}>Send report</button><button type="button" className="btn-ghost" onClick={() => setOpen(false)}>Close</button></div></form>);
}

export function CommentForm({ slug, loggedIn }: { slug: string; loggedIn: boolean }) {
  const r = useRouter(); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  if (!loggedIn) return <p className="panel p-4 text-sm text-muted"><a className="text-accent2 underline" href={`/login?next=/mods/${slug}?tab=comments`}>Log in</a> to join the conversation.</p>;
  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = e.currentTarget; setBusy(true); setErr("");
    const res = await call(`/api/v1/mods/${slug}/comments`, "POST", { body: new FormData(form).get("body") });
    setBusy(false);
    if (!res.ok) return setErr(res.data.error || "Failed");
    form.reset(); r.refresh();
  }
  return (<form onSubmit={send} className="space-y-3"><label htmlFor="cbody" className="sr-only">Your comment</label><textarea id="cbody" name="body" rows={3} maxLength={2000} required placeholder="Share feedback or ask a question" className="input !h-auto py-2" />
    <p role="alert" className="text-sm text-red-300">{err}</p><button className="btn" disabled={busy}>{busy ? "Posting..." : "Post comment"}</button></form>);
}

export function DeleteComment({ slug, id }: { slug: string; id: number }) {
  const r = useRouter();
  return <button className="text-xs text-muted hover:text-ink" onClick={async () => { if (confirm("Delete this comment?")) { await call(`/api/v1/mods/${slug}/comments?id=${id}`, "DELETE"); r.refresh(); } }}>Delete</button>;
}

export function FollowCreator({ name, loggedIn, following, count }: { name: string; loggedIn: boolean; following: boolean; count: number }) {
  const r = useRouter(); const [on, setOn] = useState(following); const [n, setN] = useState(count);
  async function t() {
    if (!loggedIn) return r.push(`/login?next=/creators/${name}`);
    const res = await call(`/api/v1/creators/${name}/follow`, "POST", { on: !on });
    if (res.ok) { setOn(res.data.on); setN(res.data.count); }
  }
  return <button className={on ? "btn" : "btn-ghost"} onClick={t} aria-pressed={on}><Bell c="h-4 w-4" />{on ? "Following" : "Follow"} <span className="tnum opacity-70">{n}</span></button>;
}
