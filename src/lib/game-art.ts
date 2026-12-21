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

/** A failure for one game keeps whatever that row already had; the next start tries again. */
export async function refreshGameArt(d: Database, games: readonly { slug: string; steam?: number }[], f: typeof fetch = fetch) {
  for (const g of games) {
    if (!g.steam) continue;
    try {
      const a = await steamArt(g.steam, f);
      if (a) await d.prepare("UPDATE games SET icon=?,banner=? WHERE slug=?").run(a.icon, a.banner, g.slug);
    } catch (e) { console.warn(`[modplatform] no artwork for ${g.slug}:`, e instanceof Error ? e.message : e); }
  }
}
