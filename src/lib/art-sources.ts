/** Image choices for a game from several databases. Steam and Wikimedia need no key.
 *  SteamGridDB and RAWG join in when STEAMGRIDDB_API_KEY or RAWG_API_KEY is set (both free to request). */
import { steamArt, wikiArt } from "./game-art";

export type Choice = { source: "Steam" | "Wikimedia" | "SteamGridDB" | "RAWG"; url: string };
type Game = { name: string; steam?: number | null; wikidata?: string | null };
const HOSTS = [/\.steamstatic\.com$/, /^upload\.wikimedia\.org$/, /^cdn2\.steamgriddb\.com$/, /^media\.rawg\.io$/];

/** Only images on the sources' own hosts are ever downloaded by the server. */
export function isChoiceUrl(url: string) {
  try { const u = new URL(url); return u.protocol === "https:" && HOSTS.some((h) => h.test(u.hostname)); } catch { return false; }
}

export async function findArt(g: Game, f: typeof fetch = fetch): Promise<Choice[]> {
  const get = async <T>(url: string, headers: Record<string, string> = {}) => {
    const r = await f(url, { headers, signal: AbortSignal.timeout(10_000) });
    if (!r.ok) throw new Error("no answer");
    return (await r.json()) as T;
  };
  const steam = async (): Promise<Choice[]> => {
    const a = g.steam ? await steamArt(g.steam, f) : null;
    if (!a) return [];
    const poster = `https://cdn.cloudflare.steamstatic.com/steam/apps/${g.steam}/library_600x900_2x.jpg`;
    const hasPoster = (await f(poster, { method: "HEAD", signal: AbortSignal.timeout(10_000) })).ok;
    return [...new Set([a.banner, a.icon, ...(hasPoster ? [poster] : [])])].map((url) => ({ source: "Steam", url }));
  };
  const wiki = async (): Promise<Choice[]> => {
    const a = g.wikidata ? await wikiArt(g.wikidata, f) : null;
    return a && a.banner.includes("upload.wikimedia.org") ? [{ source: "Wikimedia", url: a.banner.replace(/\?logo$/, "") }] : [];
  };
  const grid = async (): Promise<Choice[]> => {
    const key = process.env.STEAMGRIDDB_API_KEY;
    if (!key) return [];
    const api = "https://www.steamgriddb.com/api/v2", auth = { Authorization: `Bearer ${key}` };
    const id = g.steam
      ? (await get<{ data?: { id: number } }>(`${api}/games/steam/${g.steam}`, auth)).data?.id
      : (await get<{ data?: { id: number }[] }>(`${api}/search/autocomplete/${encodeURIComponent(g.name)}`, auth)).data?.[0]?.id;
    if (!id) return [];
    const lists = await Promise.all(["heroes", "grids"].map((k) => get<{ data?: { url: string }[] }>(`${api}/${k}/game/${id}?nsfw=false&humor=false`, auth)));
    return lists.flatMap((l) => (l.data ?? []).slice(0, 6).map((x): Choice => ({ source: "SteamGridDB", url: x.url })));
  };
  const rawg = async (): Promise<Choice[]> => {
    const key = process.env.RAWG_API_KEY;
    if (!key) return [];
    const j = await get<{ results?: { background_image: string | null }[] }>(`https://api.rawg.io/api/games?page_size=4&search=${encodeURIComponent(g.name)}&key=${encodeURIComponent(key)}`);
    return (j.results ?? []).flatMap((x) => (x.background_image ? [{ source: "RAWG" as const, url: x.background_image }] : []));
  };
  // one source failing never hides the others
  const all = await Promise.allSettled([steam(), grid(), rawg(), wiki()]);
  return all.flatMap((r) => (r.status === "fulfilled" ? r.value : [])).filter((c) => isChoiceUrl(c.url));
}
