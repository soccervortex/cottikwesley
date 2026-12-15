/** Seed demo content. Everything created here is flagged is_seed=1 and shown with a "Sample" badge. Run: npm run seed (add -- --reset to wipe seed rows first). */
import crypto from "node:crypto";
import { db } from "../src/lib/db";

const d = db();
if (process.argv.includes("--reset")) { d.prepare("DELETE FROM mods WHERE is_seed=1").run(); d.prepare("DELETE FROM users WHERE is_seed=1").run(); }

const CREATORS: [string, string, number][] = [
  ["lumenworks", "Lighting and shader tinkerer. Making games look the way memory says they did.", 48],
  ["quillsmith", "Quality of life tools and libraries. Small mods, tidy code.", 260],
  ["brasshorn", "Composer. Music and sound replacements recorded with a live quartet.", 20],
  ["nightcartographer", "Maps, quests and strange new places for patient explorers.", 200],
  ["ploughshare", "Cozy gameplay mods for builders and farmers.", 130],
  ["redlinegarage", "Cars, tracks and tuning parts for racing fans.", 350],
];
const uid = new Map<string, number>();
for (const [name, bio, hue] of CREATORS) {
  d.prepare("INSERT OR IGNORE INTO users(username,email,password_hash,bio,hue,is_seed) VALUES(?,?,?,?,?,1)").run(name, `${name}@seed.invalid`, "seed$unusable$" + crypto.randomBytes(8).toString("hex"), bio, hue);
  uid.set(name, (d.prepare("SELECT id FROM users WHERE username=?").get(name) as { id: number }).id);
}
// [slug, name, category, game, summary, author, downloads, features]
const MODS: [string, string, string, string, string, string, number, string[]][] = [
  ["better-lighting", "Better Lighting", "Graphics", "voxelcraft", "Realistic dynamic lighting with soft shadows and warm torchlight.", "lumenworks", 184200, ["Soft shadows from every light source", "Warm torchlight with gentle flicker", "Presets for low, medium and high end GPUs"]],
  ["inventory-plus", "Inventory Plus", "Utility", "voxelcraft", "Sort, search and stack your inventory with one key.", "quillsmith", 96400, ["One key sorting for chests and backpacks", "Search box that highlights matching items", "Works with any storage block"]],
  ["epic-soundtrack", "Epic Soundtrack", "Audio", "starforge", "Orchestral music replacement recorded with a live quartet.", "brasshorn", 41200, ["Forty minutes of new music", "Adaptive layers for combat and exploration", "Optional silence during menus"]],
  ["hardcore-mode", "Hardcore Mode", "Gameplay", "starforge", "Permadeath, scarce supplies and tougher enemy fleets.", "ploughshare", 28800, ["Permadeath for flagships", "Scarcer fuel and ammo", "Smarter enemy fleet tactics"]],
  ["modlib", "ModLib", "Library", "voxelcraft", "Shared API and helpers for mod authors.", "quillsmith", 312000, ["Config screens in three lines of code", "Event bus and keybinding helpers", "No gameplay changes on its own"]],
  ["dusk-shaders", "Dusk Shaders", "Graphics", "voxelcraft", "Cinematic sunsets, volumetric fog and water reflections.", "lumenworks", 151900, ["Volumetric fog and god rays", "Screen space water reflections", "Colour grading profiles"]],
  ["deep-caverns", "Deep Caverns", "Content", "voxelcraft", "Twelve new cave biomes with unique ores and creatures.", "nightcartographer", 73500, ["Twelve hand tuned cave biomes", "Seven new ores and tools", "Ambient cave sounds"]],
  ["fleet-commander-ui", "Fleet Commander UI", "Utility", "starforge", "A cleaner fleet panel with grouping, filters and hotkeys.", "quillsmith", 52300, ["Group ships and issue orders at once", "Filter by role, damage or fuel", "Fully rebindable hotkeys"]],
  ["nebula-skies", "Nebula Skies", "Graphics", "starforge", "Hand painted nebulae and a new skybox for every sector.", "lumenworks", 33100, ["Sixty hand painted skyboxes", "Subtle parallax while panning", "No performance cost on mid range PCs"]],
  ["trade-routes", "Trade Routes", "Gameplay", "starforge", "Automated freight lanes and a living market economy.", "ploughshare", 19700, ["Automated freight lanes", "Prices react to supply and raids", "Works with existing stations"]],
  ["oathbound-quests", "Oathbound Quests", "Content", "ironveil", "Forty hours of new questlines across the northern marches.", "nightcartographer", 88600, ["Forty hours of voiced quests", "Branching choices with lasting effects", "Four new towns to explore"]],
  ["ashen-armory", "Ashen Armory", "Content", "ironveil", "Over two hundred weapons and armor sets with lore.", "nightcartographer", 61400, ["200+ weapons and armor sets", "Every item has a short lore entry", "Balanced for the base game curve"]],
  ["grim-combat-overhaul", "Grim Combat Overhaul", "Gameplay", "ironveil", "Weighty melee, stamina and parry timing rebalanced.", "ploughshare", 120300, ["Heavier hits and slower recoveries", "Tighter parry windows", "Stamina rebalanced for every weapon class"]],
  ["ironveil-ost-remix", "Ironveil Remix", "Audio", "ironveil", "Dark ambient remixes of the original score.", "brasshorn", 14200, ["Twenty four remixed tracks", "Ambient drones for dungeons", "Drop in replacement"]],
  ["touge-pack", "Touge Mountain Pack", "Content", "driftline", "Six night time mountain passes with dynamic weather.", "redlinegarage", 47800, ["Six new passes", "Dynamic rain and fog", "Time trial leaderboards"]],
  ["tuner-garage", "Tuner Garage", "Gameplay", "driftline", "Deep part tuning with dyno charts and setup sharing.", "redlinegarage", 39000, ["Live dyno charts", "Share setups with a code", "Over 120 new parts"]],
  ["pit-radio", "Pit Radio", "Audio", "driftline", "Engineer voice lines and dynamic race radio.", "brasshorn", 8800, ["Three engineer voices", "Warnings for tyres and fuel", "Volume per channel"]],
  ["harbor-expansion", "Harbor Expansion", "Content", "tidehaven", "New docks, boats and a fishing guild with quests.", "ploughshare", 66900, ["New docks and four boats", "A fishing guild with quests", "Co-op friendly"]],
  ["cozy-interface", "Cozy Interface", "Utility", "tidehaven", "Warm hand drawn UI with larger text options.", "quillsmith", 24500, ["Hand drawn icons", "Text size from 100 to 200 percent", "Colour blind friendly palette"]],
  ["seasons-reborn", "Seasons Reborn", "Gameplay", "tidehaven", "Four seasons with crops, weather and festivals.", "ploughshare", 101700, ["Four seasons with unique crops", "Weather that affects fishing", "Eight seasonal festivals"]],
];
const NOTES = ["Fixed a crash on startup with some GPU drivers.", "Improved performance and reduced memory use.", "Added new configuration options and translations.", "Initial public release."];
const COMMENTS = ["Works great on the newest version. Thanks for the quick update!", "Any plans for controller support? Otherwise perfect.", "Installed alongside twenty other mods without a single conflict.", "Best mod in this category by a distance."];

const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const insMod = d.prepare("INSERT INTO mods(slug,name,summary,description,category,game_slug,author_id,license,status,is_seed,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,'approved',1,?,?)");
const insVer = d.prepare("INSERT INTO versions(mod_id,version,channel,game_versions,loaders,changelog,file_name,size,downloads,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)");
const insStat = d.prepare("INSERT OR REPLACE INTO download_stats(mod_id,day,count) VALUES(?,?,?)");
const day = (n: number) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10) + " 12:00:00";

d.transaction(() => {
  let n = 0;
  for (const [slug, name, category, game, summary, author, downloads, feats] of MODS) {
    if (d.prepare("SELECT 1 FROM mods WHERE slug=?").get(slug)) continue;
    const h = hash(slug), g = d.prepare("SELECT loaders,versions FROM games WHERE slug=?").get(game) as { loaders: string; versions: string };
    const L: string[] = JSON.parse(g.loaders), V: string[] = JSON.parse(g.versions);
    const desc = `## About\n${summary}\n\nBuilt for the current releases and tested alongside popular mods. It is lightweight and can be removed at any time without breaking your saves.\n\n## Features\n${feats.map((f) => "- " + f).join("\n")}\n\n## Installation\nDownload the file that matches your game version and loader, put it in your mods folder and start the game.`;
    const id = Number(insMod.run(slug, name, summary, desc, category, game, uid.get(author)!, ["MIT", "CC BY 4.0", "Custom"][h % 3], day(120 + (h % 200)), day(1 + (h % 40))).lastInsertRowid);
    const loader = L[h % L.length], vers = [`${1 + (h % 3)}.${h % 5}.2`, `${1 + (h % 3)}.${h % 5}.1`, `${1 + (h % 3)}.${h % 5}.0`];
    const total = downloads, split = [0.5, 0.3, 0.2];
    vers.forEach((ver, i) => insVer.run(id, ver, i === 2 && h % 2 ? "beta" : "release", JSON.stringify(V.slice(i, i + 1 + (h % 2))), JSON.stringify([loader]), `- ${NOTES[i]}\n- ${NOTES[(i + 1) % 4]}`, `${slug}-${ver}.zip`, 900_000 + ((h >> (i + 2)) % 9_000_000), Math.round(total * split[i]), day(i === 0 ? 1 + (h % 40) : 40 + i * 50 + (h % 30))));
    for (let k = 0; k < 30; k++) insStat.run(id, day(k).slice(0, 10), Math.max(1, Math.round((total / 400) * (0.6 + ((hash(slug + k) % 80) / 100)))));
    CREATORS.forEach(([c], i) => { if (c !== author && (h + i) % 3 === 0) { const u = uid.get(c)!; d.prepare("INSERT OR IGNORE INTO follows(user_id,mod_id) VALUES(?,?)").run(u, id); d.prepare("INSERT OR IGNORE INTO ratings(user_id,mod_id,stars) VALUES(?,?,?)").run(u, id, 4 + ((h + i) % 2)); if (i % 2) d.prepare("INSERT INTO comments(mod_id,user_id,body,created_at) VALUES(?,?,?,?)").run(id, u, COMMENTS[(h + i) % 4], day(1 + ((h + i) % 20))); } });
    n++;
  }
  console.log(`Seeded ${n} mods, ${CREATORS.length} creators.`);
})();
