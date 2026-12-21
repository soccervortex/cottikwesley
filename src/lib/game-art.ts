/** Game artwork comes straight from Steam: the server looks up the image URLs at startup and stores them.
 *  next/image downloads, resizes and caches them. The artwork belongs to the game publishers. */
import type { Database } from "./pg";

export async function steamArt(app: number, f: typeof fetch = fetch): Promise<{ icon: string; banner: string } | null> {
  const opts = { signal: AbortSignal.timeout(15_000) };
  const r = await f(`https://store.steampowered.com/api/appdetails?appids=${app}&filters=basic`, opts);
  const header: string | undefined = r.ok ? ((await r.json()) as Record<string, { data?: { header_image?: string } }>)?.[app]?.data?.header_image : undefined;
  if (!header) return null;
  const hero = `https://cdn.cloudflare.steamstatic.com/steam/apps/${app}/library_hero.jpg`;
  return { icon: header, banner: (await f(hero, { ...opts, method: "HEAD" })).ok ? hero : header };
}

type Claims = Record<string, { mainsnak?: { datavalue?: { value: string } } }[]>;
const UA = { "User-Agent": "ModPlatform" };

/** Games known from Wikidata: the Steam art when it has a Steam id, else a free Wikimedia Commons picture, else its logo.
 *  "?logo" marks a logo, which must be shown whole and not cropped. */
export async function wikiArt(qid: string, f: typeof fetch = fetch): Promise<{ icon: string; banner: string } | null> {
  const get = async (url: string) => (await f(url, { headers: UA, signal: AbortSignal.timeout(15_000) })).json();
  const j = (await get(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims&ids=${qid}`)) as { entities?: Record<string, { claims?: Claims }> };
  const c = j.entities?.[qid]?.claims ?? {}, first = (p: string) => c[p]?.[0]?.mainsnak?.datavalue?.value;
  const app = Number(first("P1733"));
  if (app) { const a = await steamArt(app, f); if (a) return a; }
  const photo = first("P18"), file = photo ?? first("P154");
  if (!file) return null;
  const i = (await get(`https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url&iiurlwidth=1280&titles=${encodeURIComponent("File:" + file)}`)) as { query?: { pages?: Record<string, { imageinfo?: { thumburl?: string }[] }> } };
  const url = Object.values(i.query?.pages ?? {})[0]?.imageinfo?.[0]?.thumburl?.split("?")[0];
  if (!url) return null;
  const marked = photo ? url : url + "?logo";
  return { icon: marked, banner: marked };
}

/** A failure for one game keeps whatever that row already had; the next start tries again. */
export async function refreshGameArt(d: Database, games: readonly { slug: string; steam?: number | null; wikidata?: string | null }[], f: typeof fetch = fetch) {
  for (const g of games) {
    if (!g.steam && !g.wikidata) continue;
    try {
      const a = g.steam ? await steamArt(g.steam, f) : await wikiArt(g.wikidata!, f);
      // a wide logo makes a poor square icon, so it never replaces an icon the game already has
      if (a) await d.prepare(`UPDATE games SET icon=${a.icon.endsWith("?logo") ? "COALESCE(icon,?)" : "?"},banner=? WHERE slug=? AND COALESCE(banner,'') NOT LIKE '/api/v1/games/art%'`).run(a.icon, a.banner, g.slug);
    } catch (e) { console.warn(`[modplatform] no artwork for ${g.slug}:`, e instanceof Error ? e.message : e); }
  }
}
