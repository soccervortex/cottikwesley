import { Mod, QueueItem, MobileJob } from "./types";
const seed: Mod[] = [
  ["better-lighting", "Better Lighting", "Graphics", "Voxelcraft", "Realistic dynamic lighting."],
  ["inventory-plus", "Inventory Plus", "Utility", "Voxelcraft", "Sort, search and stack your inventory."],
  ["epic-soundtrack", "Epic Soundtrack", "Audio", "Starforge", "Orchestral music replacement."],
  ["hardcore-mode", "Hardcore Mode", "Gameplay", "Starforge", "Permadeath and tougher enemies."],
  ["modlib", "ModLib", "Library", "Voxelcraft", "Shared API for mod authors."],
].map(([slug, name, category, game, summary], i) => ({ id: String(i + 1), slug, name, summary, description: summary + " Full description goes here.", category, game, author: "creator" + (i % 2 + 1), downloads: 1000 * (i + 1) * 7, version: "1.0." + i, sizeBytes: 2_000_000 + i * 500_000, status: "approved" as const }));
const g = globalThis as unknown as { __s?: { mods: Mod[]; queue: QueueItem[]; mobile: MobileJob[]; chunks: Map<string, Map<number, number>> } };
export const db = (g.__s ??= { mods: seed, queue: [] as QueueItem[], mobile: [] as MobileJob[], chunks: new Map<string, Map<number, number>>() });
export function searchMods(q = "", category = "", game = "") {
  const t = q.toLowerCase();
  return db.mods.filter((m) => m.status === "approved" && (!t || (m.name + m.summary).toLowerCase().includes(t)) && (!category || m.category.toLowerCase() === category.toLowerCase()) && (!game || m.game.toLowerCase() === game.toLowerCase()));
}
