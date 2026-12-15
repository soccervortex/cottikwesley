import SafeImage, { Tile } from "./SafeImage";
import { iconUrl } from "@/lib/ui";
import type { ModRow } from "@/lib/types";
type T = Pick<ModRow, "slug" | "icon_file" | "icon_url" | "gallery" | "name" | "game_banner" | "hue">;
const SIZES = "(min-width:1280px) 25vw, (min-width:640px) 50vw, 100vw";
/** Square mod icon. Falls back to the first letter on a tinted tile when a mod has no image. */
export function ModIcon({ m, size = 48, className = "" }: { m: Pick<T, "slug" | "icon_file" | "icon_url" | "name">; size?: number; className?: string }) {
  const u = iconUrl(m);
  return u ? <SafeImage src={u} fallbackName={m.name} alt="" width={size} height={size} sizes={`${size}px`} className={`shrink-0 rounded-lg bg-s3 object-cover ${className}`} style={{ width: size, height: size }} />
    : <span aria-hidden className={`grid shrink-0 place-items-center rounded-lg bg-s3 font-semibold text-soft ${className}`} style={{ width: size, height: size }}>{m.name[0]}</span>;
}
/** 16:9 cover: the first gallery image when there is one, else the icon centred over a blurred copy of itself. */
export default function Thumb({ m, priority = false, sizes = SIZES }: { m: T; priority?: boolean; sizes?: string }) {
  const cover = m.gallery?.[0], u = iconUrl(m);
  if (cover) return <SafeImage src={cover} fallbackName={m.name} hue={m.hue} alt={`${m.name} screenshot`} fill sizes={sizes} priority={priority} className="object-cover" />;
  return (<div className="relative h-full w-full overflow-hidden bg-s2">
    {u ? <><SafeImage src={u} fallbackName={m.name} hue={m.hue} alt="" fill sizes="64px" className="scale-150 object-cover opacity-40 blur-2xl" /><SafeImage src={u} fallbackName={m.name} hue={m.hue} alt={`${m.name} icon`} width={96} height={96} sizes="96px" priority={priority} className="absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-2xl object-cover shadow-lg" /></> : m.game_banner ? <SafeImage src={m.game_banner} fallbackName={m.name} hue={m.hue} alt="" fill sizes={sizes} className="object-cover opacity-60" /> : <Tile name={m.name} hue={m.hue} fill />}</div>);
}
