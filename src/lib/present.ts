import type { ModRow } from "./types";
/** Public JSON shape. Keeps the legacy fields (id, slug, name, summary, category, game, author, downloads, version, sizeBytes, status, loader, updated). */
export const publicMod = (m: ModRow) => ({
  id: String(m.id), slug: m.slug, name: m.name, summary: m.summary, category: m.category, game: m.game, gameSlug: m.game_slug, author: m.author,
  downloads: m.downloads, version: m.version, sizeBytes: m.size ?? 0, status: m.status, loader: m.loaders[0] ?? null, loaders: m.loaders, gameVersions: m.game_versions,
  followers: m.followers, rating: Math.round(m.rating * 10) / 10, premium: !!m.premium, origin: m.origin, originUrl: m.origin_url || null, originAuthor: m.origin_author || null, icon: m.icon_url, gallery: m.gallery, tags: m.tags, license: m.license, updated: m.updated_at,
});
