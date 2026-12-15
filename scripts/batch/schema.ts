/** Batch schema: records for games, creators and mods. See README ("Batch import"). */
export type BGame = { type: "game"; slug: string; name: string; tagline: string; genre: string; hue: number; loaders: string[]; versions: string[]; icon: string | null; banner: string | null; credit: string; official: string };
export type BCreator = { type: "creator"; origin: string; name: string; url: string; avatar: string | null; bio?: string };
export type BVersion = { version: string; channel: string; gameVersions: string[]; loaders: string[]; changelog: string; externalUrl: string; fileName: string; size: number; downloads: number; created: string };
export type BMod = {
  type: "mod"; origin: string; originId: string; gameSlug: string; name: string; summary: string; description: string; category: string; tags: string[];
  author: { name: string; url: string; avatar: string | null }; license: string; originUrl: string; sourceUrl: string; issuesUrl: string;
  icon: string | null; gallery: string[]; downloads: number; followers: number; created: string; updated: string; versions: BVersion[];
};
export type BRecord = BGame | BCreator | BMod;

export const CATEGORIES = ["Gameplay", "Content", "Utility", "Library", "Graphics", "Audio"];
const noDash = (s: string) => s.replace(/[—–]/g, "-");
const str = (v: unknown, d = "") => (typeof v === "string" ? noDash(v).trim() : d);
const num = (v: unknown) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.floor(Number(v)) : 0);
const arr = (v: unknown, max = 50) => (Array.isArray(v) ? v.filter((x) => typeof x === "string" && x).map((x) => noDash(x).trim()).slice(0, max) : []);
const https = (s: string) => /^https:\/\/[^\s]+$/.test(s);
const media = (s: unknown) => (typeof s === "string" && (s.startsWith("/media/") || https(s)) ? s : null);
const iso = (v: unknown) => { const t = Date.parse(String(v)); return Number.isFinite(t) ? new Date(t).toISOString() : new Date(0).toISOString(); };

/** Returns a normalized record or an error string. Images may be https URLs (downloaded by the importer) or /media/... paths. */
export function normalize(raw: any): BRecord | string {
  if (!raw || typeof raw !== "object") return "not an object";
  const t = raw.type;
  if (t === "game") {
    const slug = str(raw.slug);
    if (!/^[a-z0-9][a-z0-9-]{1,60}$/.test(slug)) return `game: bad slug "${slug}"`;
    if (!str(raw.name)) return `game ${slug}: missing name`;
    // A non-https official site (some store entries only have http) falls back to the Steam store page found in the artwork URL.
    const app = /steam\/apps\/(\d+)\//.exec(String(raw.icon || raw.banner || ""))?.[1];
    if (raw.official && !https(str(raw.official))) raw.official = app ? `https://store.steampowered.com/app/${app}` : "";
    return { type: "game", slug, name: str(raw.name).slice(0, 80), tagline: str(raw.tagline).slice(0, 200), genre: str(raw.genre, "Game").slice(0, 40), hue: num(raw.hue) % 360, loaders: arr(raw.loaders, 12), versions: arr(raw.versions, 24), icon: media(raw.icon), banner: media(raw.banner), credit: str(raw.credit, "Official store artwork, property of its respective owners."), official: str(raw.official) };
  }
  if (t === "creator") {
    const name = str(raw.name), origin = str(raw.origin).toLowerCase();
    if (!name || !origin) return "creator: name and origin are required";
    if (!https(str(raw.url))) return `creator ${name}: url must be an https link to the original profile`;
    return { type: "creator", origin, name: name.slice(0, 60), url: str(raw.url), avatar: media(raw.avatar), bio: str(raw.bio).slice(0, 400) || undefined };
  }
  if (t === "mod") {
    const id = `${str(raw.origin)}:${str(raw.originId)}`;
    if (!str(raw.origin) || !str(raw.originId)) return "mod: origin and originId are required";
    if (!/^[a-z0-9][a-z0-9-]{1,60}$/.test(str(raw.gameSlug))) return `mod ${id}: bad gameSlug`;
    if (!str(raw.name)) return `mod ${id}: missing name`;
    if (!https(str(raw.originUrl))) return `mod ${id}: originUrl must be an https link to the original page`;
    const a = raw.author || {};
    if (!str(a.name)) return `mod ${id}: author.name (originAuthor) is required`;
    if (!https(str(a.url))) return `mod ${id}: author.url must be an https link to the original profile`;
    if (!str(raw.license)) return `mod ${id}: license is required (use "See source page" when the source gives none)`;
    const vs: BVersion[] = (Array.isArray(raw.versions) ? raw.versions : []).map((v: any) => ({ version: str(v?.version).slice(0, 30), channel: ["release", "beta", "alpha"].includes(v?.channel) ? v.channel : "release", gameVersions: arr(v?.gameVersions, 20), loaders: arr(v?.loaders, 10), changelog: str(v?.changelog).slice(0, 3000), externalUrl: str(v?.externalUrl), fileName: str(v?.fileName, "download").slice(0, 120), size: num(v?.size), downloads: num(v?.downloads), created: iso(v?.created) })).filter((v: BVersion) => v.version && https(v.externalUrl));
    if (!vs.length) return `mod ${id}: needs at least one version with an https externalUrl (download or original page)`;
    return { type: "mod", origin: str(raw.origin).toLowerCase(), originId: str(raw.originId), gameSlug: str(raw.gameSlug), name: str(raw.name).slice(0, 80), summary: str(raw.summary).slice(0, 200), description: str(raw.description).slice(0, 6000), category: CATEGORIES.includes(raw.category) ? raw.category : "Gameplay", tags: arr(raw.tags, 8),
      author: { name: str(a.name).slice(0, 60), url: str(a.url), avatar: media(a.avatar) }, license: str(raw.license).slice(0, 80), originUrl: str(raw.originUrl), sourceUrl: https(str(raw.sourceUrl)) ? str(raw.sourceUrl) : "", issuesUrl: https(str(raw.issuesUrl)) ? str(raw.issuesUrl) : "",
      icon: media(raw.icon), gallery: arr(raw.gallery, 6).map((g) => media(g)).filter((g): g is string => !!g), downloads: num(raw.downloads), followers: num(raw.followers), created: iso(raw.created), updated: iso(raw.updated), versions: vs };
  }
  return `unknown type "${t}" (use game, creator or mod)`;
}
