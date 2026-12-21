/** Adding games without typos or duplicates, using free sources that need no key: the Steam store and Wikidata (CC0).
 *  People pick a search result; the name always comes from the source, never from the request. */
export type Found = { source: "steam" | "wikidata"; id: string; name: string; note: string };

/** "R.E.P.O." and "repo" are the same game. */
export const nameKey = (s: string) => s.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
export const slugOf = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

async function getJson<T>(f: typeof fetch, url: string): Promise<T> {
  const r = await f(url, { headers: { "User-Agent": "ModPlatform" }, signal: AbortSignal.timeout(10_000) });
  if (!r.ok) throw new Error("The game database did not answer");
  return (await r.json()) as T;
}
const WD = "https://www.wikidata.org/w/api.php?format=json&";
const isGame = (d = "") => /video game/i.test(d) && !/series|franchise|\bmod\b|expansion|downloadable content/i.test(d);

async function steam(q: string, f: typeof fetch): Promise<Found[]> {
  const j = await getJson<{ items?: { type: string; id: number; name: string }[] }>(f, `https://store.steampowered.com/api/storesearch/?cc=us&l=english&term=${encodeURIComponent(q)}`);
  return (j.items ?? []).filter((i) => i.type === "app").map((i) => ({ source: "steam", id: String(i.id), name: i.name, note: "Steam" }));
}
async function wikidata(q: string, f: typeof fetch): Promise<Found[]> {
  const j = await getJson<{ search?: { id: string; label: string; description?: string }[] }>(f, `${WD}action=wbsearchentities&language=en&type=item&limit=20&search=${encodeURIComponent(q)}`);
  return (j.search ?? []).filter((i) => isGame(i.description)).map((i) => ({ source: "wikidata", id: i.id, name: i.label, note: i.description! }));
}
/** Steam first (it brings artwork); Wikidata adds what Steam does not have. One failing source does not hide the other. */
export async function searchCatalog(q: string, f: typeof fetch = fetch): Promise<Found[]> {
  const [a, b] = await Promise.allSettled([steam(q, f), wikidata(q, f)]);
  if (a.status === "rejected" && b.status === "rejected") throw new Error("The game databases did not answer. Try again later.");
  const seen = new Set<string>();
  return [a, b].flatMap((r) => (r.status === "fulfilled" ? r.value : [])).filter((x) => !seen.has(nameKey(x.name)) && !!seen.add(nameKey(x.name)));
}
/** Re-reads the picked item at its source. Null when it is not a game. */
export async function lookupGame(source: string, id: string, f: typeof fetch = fetch): Promise<Found | null> {
  if (source === "steam" && /^\d{1,9}$/.test(id)) {
    const j = await getJson<Record<string, { data?: { type: string; name: string } }>>(f, `https://store.steampowered.com/api/appdetails?filters=basic&l=english&appids=${id}`);
    const d = j?.[id]?.data;
    return d?.type === "game" ? { source, id, name: d.name, note: "Steam" } : null;
  }
  if (source === "wikidata" && /^Q\d{1,12}$/.test(id)) {
    const j = await getJson<{ entities?: Record<string, { labels?: { en?: { value: string } }; descriptions?: { en?: { value: string } } }> }>(f, `${WD}action=wbgetentities&props=labels%7Cdescriptions&languages=en&ids=${id}`);
    const e = j.entities?.[id], name = e?.labels?.en?.value, note = e?.descriptions?.en?.value;
    return name && isGame(note) ? { source, id, name, note: note! } : null;
  }
  return null;
}
