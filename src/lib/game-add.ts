import { db } from "./db";
import { nameKey, slugOf, type Found } from "./game-catalog";

type Row = { slug: string; name: string; status: string; steam_id: number | null; wikidata_id: string | null };

/** Returns the existing game when this one is already known, otherwise adds it. */
export async function addGame(g: Found, approved: boolean): Promise<{ slug: string; status: string; existed: boolean }> {
  const d = db(), steamId = g.source === "steam" ? Number(g.id) : null, wd = g.source === "wikidata" ? g.id : null;
  const rows = (await d.prepare("SELECT slug,name,status,steam_id,wikidata_id FROM games").all()) as Row[];
  const have = rows.find((r) => (steamId && r.steam_id === steamId) || (wd && r.wikidata_id === wd) || nameKey(r.name) === nameKey(g.name));
  if (have) return { slug: have.slug, status: have.status, existed: true };
  let slug = slugOf(g.name) || `${g.source}-${g.id}`.toLowerCase();
  if (rows.some((r) => r.slug === slug)) slug = `${slug}-${g.id.toLowerCase()}`;
  const status = approved ? "approved" : "pending", hue = [...slug].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
  await d.prepare("INSERT INTO games(slug,name,tagline,genre,hue,loaders,versions,official_url,status,steam_id,wikidata_id) VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING")
    .run(slug, g.name, `Mods for ${g.name}.`, "Game", hue, JSON.stringify(["BepInEx", "Other"]), JSON.stringify(["Latest", "Previous", "Beta"]), steamId ? `https://store.steampowered.com/app/${steamId}/` : "", status, steamId, wd);
  return { slug, status, existed: false };
}
