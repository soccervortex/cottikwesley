import Art from "./Art";
import { iconUrl } from "@/lib/ui";
import type { ModRow } from "@/lib/types";
/** Mod thumbnail: uploaded icon when present, generated game artwork otherwise. */
export default function Thumb({ m }: { m: Pick<ModRow, "slug" | "hue" | "game_slug" | "icon_file" | "name"> }) {
  const u = iconUrl(m);
  // eslint-disable-next-line @next/next/no-img-element
  return u ? <img src={u} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Art seed={m.slug} hue={m.hue} game={m.game_slug} />;
}
