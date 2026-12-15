/** Rebuilds data/catalog.json and public/media from real sources. Usage: npx tsx scripts/import/index.ts [game ...]  (no args = everything). Then: npm run import:load */
import fs from "node:fs";
import path from "node:path";
import { GAMES } from "./games";
import { ROOT, saveImage, slugify } from "./common";
import { importModrinth, mcSort } from "./modrinth";
import { importGithub } from "./github";
import { importUmod, importSteam } from "./others";
import { minecraftIcon } from "./mcicon";
import type { CMod } from "./types";

const SRC: Record<string, () => Promise<CMod[]>> = {
  minecraft: importModrinth,
  skyrim: async () => importGithub(GAMES[1], ["topic:skyrim-mod", "topic:skse", "topic:skyrim-se", "topic:skyrim-modding", "skyrim mod in:name,description", "topic:skyrim"], 22),
  "fallout-4": async () => importGithub(GAMES[2], ["topic:fallout4-mod", "topic:f4se", "topic:fallout4", "topic:fallout-4-mod", "fallout 4 mod in:name,description"], 22),
  "stardew-valley": async () => importGithub(GAMES[3], ["topic:stardew-valley-mod", "topic:smapi-mod", "topic:smapi", "topic:stardewvalley-mod", "topic:stardew-mod", "stardew valley mod in:name,description"], 22),
  "cyberpunk-2077": async () => importGithub(GAMES[4], ["topic:cyberpunk2077-mod", "topic:cyberpunk-2077-mod", "topic:red4ext", "topic:cyber-engine-tweaks", "topic:cyberpunk2077", "cyberpunk 2077 mod in:name,description"], 22),
  "sims-4": async () => importGithub(GAMES[5], ["topic:sims4-mod", "topic:sims4", "topic:sims-4-mod", "topic:ts4-mod", "sims 4 mod in:name,description"], 22, 5),
  "garrys-mod": () => importSteam("garrys-mod", 4000, "Workshop", 22, "Latest"),
  "baldurs-gate-3": async () => importGithub(GAMES[7], ["topic:bg3-mod", "topic:baldursgate3", "topic:baldurs-gate-3", "topic:bg3", "baldur's gate 3 mod in:name,description"], 22, 8),
  rust: () => importUmod(24),
  terraria: async () => [...(await importSteam("terraria", 1281930, "tModLoader", 22, "1.4.4"))],
  rimworld: () => importSteam("rimworld", 294100, "Workshop", 22, "1.5"),
  "project-zomboid": () => importSteam("project-zomboid", 108600, "Workshop", 22, "Build 41"),
  "dont-starve-together": () => importSteam("dont-starve-together", 322330, "Workshop", 22, "Latest"),
  "left-4-dead-2": () => importSteam("left-4-dead-2", 550, "Workshop", 22, "Latest"),
  starbound: () => importSteam("starbound", 211820, "Workshop", 22, "Latest"),
  valheim: async () => importGithub(GAMES[15], ["topic:valheim-mod", "topic:valheim", "topic:valheim-mods", "valheim mod in:name,description"], 20, 5),
  "elden-ring": async () => importGithub(GAMES[16], ["topic:elden-ring", "topic:eldenring", "topic:elden-ring-mod", "elden ring mod in:name,description"], 20, 15),
  satisfactory: async () => importGithub(GAMES[17], ["topic:satisfactory-mod", "topic:satisfactory", "topic:satisfactory-modding", "satisfactory mod in:name,description"], 20, 5),
  subnautica: async () => importGithub(GAMES[18], ["topic:subnautica-mod", "topic:subnautica", "topic:subnautica-modding", "subnautica mod in:name,description"], 20, 5),
};

(async () => {
  const want = process.argv.slice(2), file = path.join(ROOT, "data/catalog.json");
  const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : { mods: [] };
  let mods: CMod[] = old.mods.filter((m: CMod) => want.length && !want.includes(m.gameSlug));
  for (const g of GAMES) { if (want.length && !want.includes(g.slug)) continue; console.log("== " + g.slug); try { mods.push(...(await SRC[g.slug]())); } catch (e) { console.error("FAILED", g.slug, e); } }
  const seen = new Set<string>();
  for (const m of mods) { const k = m.origin + m.originId; if (seen.has(k)) m.name = "\0dup"; seen.add(k); }
  mods = mods.filter((m) => m.name !== "\0dup");
  const games = [];
  for (const g of GAMES) {
    const mine = mods.filter((m) => m.gameSlug === g.slug);
    let loaders = g.loaders, versions = g.versions;
    if (g.slug === "minecraft") {
      const cnt = new Map<string, number>(), lc = new Map<string, number>();
      for (const m of mine) for (const v of m.versions) { v.gameVersions.forEach((x) => cnt.set(x, (cnt.get(x) || 0) + 1)); v.loaders.forEach((x) => lc.set(x, (lc.get(x) || 0) + 1)); }
      versions = [...cnt.keys()].sort(mcSort).slice(0, 16); loaders = [...lc.entries()].sort((a, b) => b[1] - a[1]).map((x) => x[0]).slice(0, 8);
    }
    let banner: string | null = null, icon: string | null = null, credit = "Official store artwork, property of its respective owners.";
    if (g.steam) {
      const cdn = `https://cdn.akamai.steamstatic.com/steam/apps/${g.steam}`;
      banner = await saveImage(`${cdn}/library_hero.jpg`, `media/games/${g.slug}-banner`, { w: 1600, q: 78 }) || await saveImage(`${cdn}/header.jpg`, `media/games/${g.slug}-banner`, { w: 1600 });
      icon = await saveImage(`${cdn}/library_600x900.jpg`, `media/games/${g.slug}-icon`, { w: 256, h: 256 }) || await saveImage(`${cdn}/header.jpg`, `media/games/${g.slug}-icon`, { w: 256, h: 256 });
    } else {
      banner = (mine.find((m) => m.originId === "complementary-reimagined" || m.name.startsWith("Complementary Shaders - Reimagined")) ?? mine.find((m) => m.gallery[0]))?.gallery[0] ?? null; // Minecraft: a gallery image from a top Modrinth mod, replaced by the generated copy below
      icon = await minecraftIcon();
      credit = "Banner: gallery image by the mod author on Modrinth. Icon generated for this site.";
    }
    games.push({ ...g, loaders, versions, banner, icon, credit, official: g.official });
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ generated: new Date().toISOString(), games, mods }, null, 1));
  console.log(`catalog: ${games.length} games, ${mods.length} mods`);
  for (const g of GAMES) console.log(g.slug, mods.filter((m) => m.gameSlug === g.slug).length);
})();
