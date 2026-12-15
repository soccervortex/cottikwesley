import { Mod } from "./types";
export type Game = { slug: string; name: string; tagline: string; genre: string; hue: number; loaders: string[]; versions: string[] };
export const GAME_LIST: Game[] = [
  { slug: "voxelcraft", name: "Voxelcraft", tagline: "Build, mine and survive in an endless block world.", genre: "Sandbox", hue: 150, loaders: ["Anvil", "Loom", "Vanilla"], versions: ["1.21", "1.20.4", "1.19.2", "1.18.2"] },
  { slug: "starforge", name: "Starforge", tagline: "Command fleets and forge stations across the outer rim.", genre: "Space strategy", hue: 215, loaders: ["Native", "Loom"], versions: ["4.2", "4.1", "3.9"] },
  { slug: "ironveil", name: "Ironveil", tagline: "A grim fantasy RPG of broken crowns and old oaths.", genre: "Action RPG", hue: 12, loaders: ["Native", "Anvil"], versions: ["2.5", "2.4", "2.0"] },
  { slug: "driftline", name: "Driftline", tagline: "Arcade racing with tuned cars and mountain passes.", genre: "Racing", hue: 285, loaders: ["Native"], versions: ["1.8", "1.7", "1.5"] },
  { slug: "tidehaven", name: "Tidehaven", tagline: "Farm, fish and build a harbor town with friends.", genre: "Life sim", hue: 188, loaders: ["Loom", "Native"], versions: ["3.1", "3.0", "2.8"] },
];
export const gameBy = (nameOrSlug: string) => GAME_LIST.find((g) => g.slug === nameOrSlug.toLowerCase() || g.name.toLowerCase() === nameOrSlug.toLowerCase());
export type Creator = { name: string; bio: string; joined: string; hue: number };
export const CREATORS: Creator[] = [
  { name: "lumenworks", bio: "Lighting and shader tinkerer. Making games look the way memory says they did.", joined: "March 2023", hue: 48 },
  { name: "quillsmith", bio: "Quality of life tools and libraries. Small mods, tidy code.", joined: "July 2022", hue: 260 },
  { name: "brasshorn", bio: "Composer. Music and sound replacements recorded with a live quartet.", joined: "January 2024", hue: 20 },
  { name: "nightcartographer", bio: "Maps, quests and strange new places for patient explorers.", joined: "November 2022", hue: 200 },
  { name: "ploughshare", bio: "Cozy gameplay mods for builders and farmers.", joined: "May 2023", hue: 130 },
  { name: "redlinegarage", bio: "Cars, tracks and tuning parts for racing fans.", joined: "February 2024", hue: 350 },
];
export const creatorBy = (n: string) => CREATORS.find((c) => c.name === n);
export const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
export const SEED: [string, string, string, string, string, string, number][] = [
  ["better-lighting", "Better Lighting", "Graphics", "Voxelcraft", "Realistic dynamic lighting with soft shadows and warm torchlight.", "lumenworks", 184200],
  ["inventory-plus", "Inventory Plus", "Utility", "Voxelcraft", "Sort, search and stack your inventory with one key.", "quillsmith", 96400],
  ["epic-soundtrack", "Epic Soundtrack", "Audio", "Starforge", "Orchestral music replacement recorded with a live quartet.", "brasshorn", 41200],
  ["hardcore-mode", "Hardcore Mode", "Gameplay", "Starforge", "Permadeath, scarce supplies and tougher enemy fleets.", "ploughshare", 28800],
  ["modlib", "ModLib", "Library", "Voxelcraft", "Shared API and helpers for mod authors.", "quillsmith", 312000],
  ["dusk-shaders", "Dusk Shaders", "Graphics", "Voxelcraft", "Cinematic sunsets, volumetric fog and water reflections.", "lumenworks", 151900],
  ["deep-caverns", "Deep Caverns", "Content", "Voxelcraft", "Twelve new cave biomes with unique ores and creatures.", "nightcartographer", 73500],
  ["fleet-commander-ui", "Fleet Commander UI", "Utility", "Starforge", "A cleaner fleet panel with grouping, filters and hotkeys.", "quillsmith", 52300],
  ["nebula-skies", "Nebula Skies", "Graphics", "Starforge", "Hand painted nebulae and a new skybox for every sector.", "lumenworks", 33100],
  ["trade-routes", "Trade Routes", "Gameplay", "Starforge", "Automated freight lanes and a living market economy.", "ploughshare", 19700],
  ["oathbound-quests", "Oathbound Quests", "Content", "Ironveil", "Forty hours of new questlines across the northern marches.", "nightcartographer", 88600],
  ["ashen-armory", "Ashen Armory", "Content", "Ironveil", "Over two hundred weapons and armor sets with lore.", "nightcartographer", 61400],
  ["grim-combat-overhaul", "Grim Combat Overhaul", "Gameplay", "Ironveil", "Weighty melee, stamina and parry timing rebalanced.", "ploughshare", 120300],
  ["ironveil-ost-remix", "Ironveil Remix", "Audio", "Ironveil", "Dark ambient remixes of the original score.", "brasshorn", 14200],
  ["touge-pack", "Touge Mountain Pack", "Content", "Driftline", "Six night time mountain passes with dynamic weather.", "redlinegarage", 47800],
  ["tuner-garage", "Tuner Garage", "Gameplay", "Driftline", "Deep part tuning with dyno charts and setups sharing.", "redlinegarage", 39000],
  ["pit-radio", "Pit Radio", "Audio", "Driftline", "Engineer voice lines and dynamic race radio.", "brasshorn", 8800],
  ["harbor-expansion", "Harbor Expansion", "Content", "Tidehaven", "New docks, boats and a fishing guild with quests.", "ploughshare", 66900],
  ["cozy-interface", "Cozy Interface", "Utility", "Tidehaven", "Warm hand drawn UI with larger text options.", "quillsmith", 24500],
  ["seasons-reborn", "Seasons Reborn", "Gameplay", "Tidehaven", "Four seasons with crops, weather and festivals.", "ploughshare", 101700],
];
const para = (m: Mod) => `${m.summary}\n\nThis mod was built for ${m.game} and tested against the latest releases. It is lightweight, works alongside most other mods and can be removed at any time without breaking your saves.\n\nFeatures:\n- Clean installation, no manual file editing\n- Configurable options in the in game menu\n- Regular updates and a public issue tracker\n\nInstallation: download the latest file for your game version, drop it into your mods folder and start the game.`;
export function seedMods(): Mod[] {
  return SEED.map(([slug, name, category, game, summary, author, downloads], i) => {
    const m = { id: String(i + 1), slug, name, summary, description: "", category, game, author, downloads, version: `${1 + (i % 3)}.${(i * 3) % 10}.${i % 4}`, sizeBytes: 1_800_000 + ((i * 731_000) % 9_000_000), status: "approved" as const, updated: `2026-${String(1 + (i * 5) % 11).padStart(2, "0")}-${String(3 + (i * 7) % 24).padStart(2, "0")}` };
    return { ...m, description: para(m) };
  });
}
export function extras(m: Mod) {
  const g = gameBy(m.game);
  const h = hash(m.slug);
  const loaders = g?.loaders ?? ["Native"], versions = g?.versions ?? ["1.0"];
  const loader = m.loader ?? loaders[h % loaders.length];
  const gv = versions.slice(0, 1 + (h % versions.length));
  const v = m.version.split(".").map(Number);
  const files = [m.version, `${v[0]}.${v[1]}.${Math.max(0, v[2] - 1)}`, `${Math.max(0, v[0] - 1)}.9.0`].map((ver, i) => ({ version: ver, channel: i === 0 ? "Release" : i === 1 ? "Release" : "Beta", gameVersion: versions[Math.min(i, versions.length - 1)], loader, size: Math.max(200_000, m.sizeBytes - i * 180_000), downloads: Math.round(m.downloads / (i + 1.6)), date: i === 0 ? m.updated ?? "2026-05-12" : `2025-${String(12 - i * 3).padStart(2, "0")}-${String(8 + i * 5)}` }));
  const notes = ["Fixed a crash on startup with some GPU drivers.", "Improved performance and reduced memory use.", "Added new configuration options and translations.", "Initial public beta."];
  const changelog = files.map((f, i) => ({ ...f, notes: [notes[i], notes[(i + 1) % 4]] }));
  const comments = [["tessa_m", "Works great on the newest version. Thanks for the quick update!", "2 days ago"], ["gridlock", "Any plans for controller support? Otherwise perfect.", "1 week ago"], ["old_wren", "Installed alongside twenty other mods without a single conflict.", "3 weeks ago"]];
  return { loader, gameVersions: gv, files, changelog, comments, followers: Math.round(m.downloads / 40), rating: 4 + (h % 10) / 10, reviews: 40 + (h % 400), license: ["MIT", "CC BY 4.0", "Custom"][h % 3], gallery: [m.slug + "a", m.slug + "b", m.slug + "c", m.slug + "d"] };
}
