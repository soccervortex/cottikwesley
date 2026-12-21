import fs from "node:fs";
import path from "node:path";
import type { Database } from "./pg";
import { DATA_DIR } from "./paths";

/** First class games. Seeded from code (no scraped catalog). Loaders and versions drive upload validation and filters. */
export const SEED_GAMES = [
  { slug: "minecraft", wikidata: "Q49740", name: "Minecraft", tagline: "Java Edition mods, modpacks and tools.", genre: "Sandbox", hue: 140, loaders: ["Fabric", "Forge", "NeoForge", "Quilt"], versions: ["1.21.4", "1.21.1", "1.20.6", "1.20.4", "1.20.1", "1.19.4", "1.18.2", "1.16.5"], official: "https://www.minecraft.net" },
  { slug: "hollow-knight-silksong", steam: 1030300, name: "Hollow Knight: Silksong", tagline: "BepInEx mods for Hornet's journey.", genre: "Metroidvania", hue: 350, loaders: ["BepInEx"], versions: ["Latest", "Previous", "Beta"], official: "https://hollowknightsilksong.com" },
  { slug: "repo", steam: 3241660, name: "R.E.P.O.", tagline: "Co-op horror mods: new items, maps and quality of life.", genre: "Co-op horror", hue: 20, loaders: ["BepInEx"], versions: ["Latest", "Previous", "Beta"], official: "https://store.steampowered.com/app/3241660/REPO/" },
  { slug: "peak", steam: 3527290, name: "PEAK", tagline: "Co-op climbing mods for you and your friends.", genre: "Co-op climbing", hue: 200, loaders: ["BepInEx"], versions: ["Latest", "Previous", "Beta"], official: "https://store.steampowered.com/app/3527290/PEAK/" },
  { slug: "palworld", steam: 1623730, name: "Palworld", tagline: "Pals, bases and servers: UE4SS and pak mods.", genre: "Survival", hue: 190, loaders: ["UE4SS", "Pak"], versions: ["Latest", "Previous", "Beta"], official: "https://www.pocketpair.jp/palworld" },
  { slug: "lethal-company", steam: 1966720, name: "Lethal Company", tagline: "Moons, items and monsters for the scrap crew.", genre: "Co-op horror", hue: 30, loaders: ["BepInEx", "LethalLib"], versions: ["Latest", "Previous", "Beta"], official: "https://store.steampowered.com/app/1966720/Lethal_Company/" },
];

/** Own art in public/media/games for games that are not on Steam. Steam games get theirs from game-art.ts. */
const art = (slug: string, kind: "icon" | "banner") => { const p = `/media/games/${slug}-${kind}.webp`; return fs.existsSync(path.join(process.cwd(), "public", p)) ? p : null; };

/** Idempotent: upsert the seed games. Art is updated when a file exists, otherwise the row keeps what it had. */
export async function seedGames(d: Database) {
  for (const g of SEED_GAMES) await d.prepare(`INSERT INTO games(slug,name,tagline,genre,hue,loaders,versions,official_url,icon,banner) VALUES(?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(slug) DO UPDATE SET name=excluded.name,tagline=excluded.tagline,genre=excluded.genre,hue=excluded.hue,loaders=excluded.loaders,versions=excluded.versions,official_url=excluded.official_url,icon=CASE WHEN games.icon LIKE '/api/v1/games/art%' THEN games.icon ELSE COALESCE(excluded.icon,games.icon) END,banner=CASE WHEN games.banner LIKE '/api/v1/games/art%' THEN games.banner ELSE COALESCE(excluded.banner,games.banner) END`)
    .run(g.slug, g.name, g.tagline, g.genre, g.hue, JSON.stringify(g.loaders), JSON.stringify(g.versions), g.official, art(g.slug, "icon"), art(g.slug, "banner"));
  for (const g of SEED_GAMES) if (g.steam) await d.prepare("UPDATE games SET steam_id=? WHERE slug=? AND steam_id IS NULL").run(g.steam, g.slug);
  for (const g of SEED_GAMES) if (g.wikidata) await d.prepare("UPDATE games SET wikidata_id=? WHERE slug=? AND wikidata_id IS NULL").run(g.wikidata, g.slug);
}

/** One time, reversible-by-backup removal of everything that came from scraping external platforms
 *  (imported creators, imported mod lists, their versions). Exports a JSON backup to DATA_DIR/backups first.
 *  Mods that a real user claimed (claimed=1) are kept. Guarded by a meta flag and an advisory lock. */
export async function purgeImported(d: Database): Promise<{ users: number; mods: number } | null> {
  if (process.env.SKIP_PURGE_IMPORTED === "1") return null;
  if ((await d.prepare("SELECT 1 FROM meta WHERE key='purged_imported_v1'").get())) return null;
  const mods = await d.prepare("SELECT * FROM mods WHERE (origin IS NOT NULL OR is_seed=1) AND claimed=0").all() as { id: number }[];
  const users = await d.prepare("SELECT id,username,external_url,external_key,bio,created_at FROM users WHERE (imported=1 OR is_seed=1) AND NOT EXISTS(SELECT 1 FROM mods m WHERE m.author_id=users.id AND m.claimed=1)").all() as { id: number }[];
  if (mods.length || users.length) {
    const dir = path.join(DATA_DIR, "backups"); fs.mkdirSync(dir, { recursive: true });
    const versions = mods.length ? await d.prepare("SELECT * FROM versions WHERE mod_id = ANY(?)").all(mods.map((m) => m.id)) : [];
    const file = path.join(dir, `imported-export-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
    fs.writeFileSync(file, JSON.stringify({ exportedAt: new Date().toISOString(), users, mods, versions }));
    console.log(`[modplatform] backup of imported content written to ${file}`);
  }
  let done = false;
  await d.tx(async () => {
    if (!((await d.prepare("SELECT pg_try_advisory_xact_lock(727003) AS ok").get()) as { ok: boolean }).ok) return;
    await d.prepare("DELETE FROM mods WHERE (origin IS NOT NULL OR is_seed=1) AND claimed=0").run();
    await d.prepare("DELETE FROM users WHERE (imported=1 OR is_seed=1) AND NOT EXISTS(SELECT 1 FROM mods m WHERE m.author_id=users.id)").run();
    await d.prepare("DELETE FROM games WHERE slug <> ALL(?) AND NOT EXISTS(SELECT 1 FROM mods m WHERE m.game_slug=games.slug)").run(SEED_GAMES.map((g) => g.slug));
    await d.prepare("DELETE FROM meta WHERE key='catalog_sig'").run();
    await d.prepare("INSERT INTO meta(key,value) VALUES('purged_imported_v1',mp_now()) ON CONFLICT DO NOTHING").run();
    done = true;
  });
  return done ? { users: users.length, mods: mods.length } : null;
}
