"use client";
import { useRouter } from "next/navigation";
import { call } from "./api-client";
export default function TakedownDone({ id }: { id: number }) {
  const r = useRouter();
  return <button className="btn-ghost" onClick={async () => { await call("/api/v1/takedown", "PATCH", { id }); r.refresh(); }}>Mark handled</button>;
}
