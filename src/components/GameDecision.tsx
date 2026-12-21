"use client";
import { useRouter } from "next/navigation";
import { call } from "./api-client";

export default function GameDecision({ slug }: { slug: string }) {
  const r = useRouter();
  const decide = async (approve: boolean) => { await call("/api/v1/games/add", "PATCH", { slug, approve }); r.refresh(); };
  return (<span className="flex gap-2"><button className="btn" onClick={() => decide(true)}>Approve</button><button className="btn-ghost" onClick={() => decide(false)}>Reject</button></span>);
}
