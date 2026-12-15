import { Mod, QueueItem, MobileJob } from "./types";
import { seedMods } from "./data";
const g = globalThis as unknown as { __s?: { mods: Mod[]; queue: QueueItem[]; mobile: MobileJob[]; chunks: Map<string, Map<number, number>> } };
export const db = (g.__s ??= { mods: seedMods(), queue: [] as QueueItem[], mobile: [] as MobileJob[], chunks: new Map<string, Map<number, number>>() });
export function searchMods(q = "", category = "", game = "") {
  const t = q.toLowerCase();
  return db.mods.filter((m) => m.status === "approved" && (!t || (m.name + m.summary + m.author).toLowerCase().includes(t)) && (!category || m.category.toLowerCase() === category.toLowerCase()) && (!game || m.game.toLowerCase() === game.toLowerCase()));
}
