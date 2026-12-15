"use client";
import { useState } from "react";
import SafeImage from "./SafeImage";
/** Screenshot viewer: one large image plus a row of thumbnails. */
export default function Gallery({ images, name }: { images: string[]; name: string }) {
  const [i, setI] = useState(0);
  if (!images.length) return null;
  return (<section aria-label="Screenshots" className="mb-6"><div className="relative aspect-[16/9] overflow-hidden rounded-xl border border-line bg-s2"><SafeImage key={images[i]} fallbackName={name} src={images[i]} unoptimized={images[i].startsWith("/api/")} alt={`${name} screenshot ${i + 1} of ${images.length}`} fill sizes="(min-width:1024px) 70vw, 100vw" priority={i === 0} className="object-contain" /></div>
    {images.length > 1 ? <div className="mt-2 flex gap-2 overflow-x-auto">{images.map((src, k) => <button key={src} type="button" onClick={() => setI(k)} aria-label={`Show screenshot ${k + 1}`} aria-pressed={k === i} className={`relative h-16 w-28 shrink-0 overflow-hidden rounded-md border ${k === i ? "border-accent" : "border-line opacity-70 hover:opacity-100"}`}><SafeImage fallbackName={name} src={src} unoptimized={src.startsWith("/api/")} alt="" fill sizes="112px" className="object-cover" /></button>)}</div> : null}</section>);
}
