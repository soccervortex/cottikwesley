import { Mod } from "./types";
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
export function gradient(m: Pick<Mod, "slug">) {
  const h = hash(m.slug) % 360;
  return `radial-gradient(circle at 80% 15%, hsl(${(h + 60) % 360} 85% 60% / .55), transparent 55%), linear-gradient(135deg, hsl(${h} 70% 38%), hsl(${(h + 40) % 360} 60% 14%))`;
}
export const rating = (m: Pick<Mod, "slug">) => 4 + (hash(m.slug) % 10) / 10;
export const fmt = (n: number) => (n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1) + "k" : String(n));
export const GAMES = ["Voxelcraft", "Starforge"];
