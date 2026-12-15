"use client";
import { useEffect, useRef, useState } from "react";
import Image, { type ImageProps } from "next/image";

const hashOf = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const initials = (name: string) => { const w = name.replace(/[^\p{L}\p{N} ]/gu, " ").trim().split(/\s+/).filter(Boolean); return ((w[0]?.[0] || "?") + (w.length > 1 ? w[1][0] : "")).toUpperCase(); };

/** Generated placeholder: a gradient from the item's hue with its initials. Never an empty box. */
export function Tile({ name, hue, fill, className = "", style }: { name: string; hue?: number; fill?: boolean; className?: string; style?: React.CSSProperties }) {
  const h = hue ?? hashOf(name) % 360;
  return (<span role="img" aria-label={name} className={`${fill ? "absolute inset-0" : "shrink-0"} grid select-none place-items-center overflow-hidden font-semibold tracking-tight text-white/85 ${className}`}
    style={{ background: `linear-gradient(135deg, hsl(${h} 45% 30%), hsl(${(h + 45) % 360} 50% 16%))`, fontSize: fill ? "clamp(1.5rem, 8vw, 3rem)" : undefined, ...style }}>{initials(name)}</span>);
}

type Props = Omit<ImageProps, "src" | "alt"> & { src?: string | null; alt?: string; fallbackName: string; hue?: number; tileClass?: string };
/** next/image that swaps to a generated tile when the source is missing, fails to load (404, blocked, broken file) or decodes to nothing. */
export default function SafeImage({ src, alt = "", fallbackName, hue, tileClass = "", className = "", style, fill, width, height, ...rest }: Props) {
  const [bad, setBad] = useState(false), ref = useRef<HTMLImageElement>(null);
  useEffect(() => { setBad(false); }, [src]);
  // an image that failed before React attached onError (server rendered page) never fires the event again
  useEffect(() => { const i = ref.current; if (i && i.complete && i.naturalWidth === 0) setBad(true); }, [src]);
  const round = /rounded-\S+/.exec(className)?.[0] || "";
  if (!src || bad) return <Tile name={fallbackName} hue={hue} fill={fill} className={`${round} ${tileClass}`} style={fill ? undefined : { width: Number(width) || undefined, height: Number(height) || undefined, ...style }} />;
  return <Image ref={ref} src={src} alt={alt} fill={fill} width={width} height={height} className={className} style={style} onError={() => setBad(true)} {...rest} />;
}
