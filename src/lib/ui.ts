import { Mod } from "./types";
import { hash, gameBy } from "./data";
export { hash };
export const rating = (m: Pick<Mod, "slug">) => 4 + (hash(m.slug) % 10) / 10;
export const fmt = (n: number) => (n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1) + "k" : String(n));
export const mb = (b: number) => (b / 1e6).toFixed(1) + " MB";
export const hueOf = (m: Pick<Mod, "game">) => gameBy(m.game)?.hue ?? 250;
