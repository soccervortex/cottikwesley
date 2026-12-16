"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { call } from "./api-client";
import { useDismiss } from "./Dismiss";
export default function UserMenu({ username, staff }: { username: string; staff: boolean }) {
  const r = useRouter(), [open, setOpen] = useState(false), root = useDismiss<HTMLDivElement>(open, () => setOpen(false));
  const out = async () => { setOpen(false); await call("/api/v1/auth/logout"); r.push("/"); r.refresh(); };
  const item = "block w-full rounded-md px-3 py-2.5 text-left text-sm text-ink hover:bg-s3";
  const close = () => setOpen(false);
  return (<div ref={root} className="relative"><button type="button" className="btn-ghost max-w-[9rem] !px-3" aria-haspopup="menu" aria-expanded={open} aria-label="Account menu" onClick={() => setOpen((o) => !o)}><span className="truncate">{username}</span></button>
    {open ? <div role="menu" className="absolute right-0 top-12 z-50 w-52 rounded-lg border border-line2 bg-s2 p-2 shadow-2xl">
      <Link className={item} onClick={close} href={`/creators/${username}`}>My profile</Link><Link className={item} onClick={close} href="/dashboard">Creator dashboard</Link><Link className={item} onClick={close} href="/library">My library</Link>
      {staff ? <Link className={item} onClick={close} href="/admin">Moderation</Link> : null}<Link className={item} onClick={close} href="/settings">Settings</Link><Link className={item} onClick={close} href="/settings#payouts">Payout account</Link><button className={item} onClick={out}>Log out</button></div> : null}</div>);
}
