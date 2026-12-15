"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { call } from "./api-client";
export default function UserMenu({ username, staff }: { username: string; staff: boolean }) {
  const r = useRouter();
  const out = async () => { await call("/api/v1/auth/logout"); r.push("/"); r.refresh(); };
  const item = "block w-full rounded-md px-3 py-2.5 text-left text-sm text-ink hover:bg-s3";
  return (<details className="relative"><summary className="btn-ghost cursor-pointer !px-3" aria-label="Account menu">{username}</summary>
    <div className="absolute right-0 top-12 z-50 w-52 rounded-lg border border-line2 bg-s2 p-2 shadow-2xl">
      <Link className={item} href={`/creators/${username}`}>My profile</Link><Link className={item} href="/dashboard">Creator dashboard</Link><Link className={item} href="/library">My library</Link>
      {staff ? <Link className={item} href="/admin">Moderation</Link> : null}<Link className={item} href="/settings">Settings</Link><button className={item} onClick={out}>Log out</button></div></details>);
}
