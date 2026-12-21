"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function GameArtUpload({ slug, name }: { slug: string; name: string }) {
  const r = useRouter(), [msg, setMsg] = useState("");
  async function send(file?: File) {
    if (!file) return;
    setMsg("Uploading...");
    const res = await fetch(`/api/v1/games/art?slug=${slug}`, { method: "POST", headers: { "Content-Type": file.type }, body: file });
    setMsg(res.ok ? "Saved" : (await res.json().catch(() => ({}))).error || "Upload failed");
    if (res.ok) r.refresh();
  }
  return (<span className="flex items-center gap-3"><input type="file" accept="image/png,image/jpeg,image/webp" aria-label={`Image for ${name}`} onChange={(e) => send(e.target.files?.[0])} className="text-sm text-muted file:mr-3 file:rounded-md file:border file:border-line2 file:bg-s2 file:px-3 file:py-1.5 file:text-ink" /><span role="status" className="text-sm text-muted">{msg}</span></span>);
}
