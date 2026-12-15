import type { MetadataRoute } from "next";
import { listGames, searchMods, creators } from "@/lib/queries";
export const dynamic = "force-dynamic";
export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const mods = searchMods({ per: 100, sort: "newest" }).rows;
  return [...["", "/games", "/mods", "/creators", "/premium", "/terms", "/privacy", "/dmca"].map((p) => ({ url: base + p })), ...listGames().map((g) => ({ url: `${base}/games/${g.slug}` })), ...creators(100).map((c) => ({ url: `${base}/creators/${c.username}` })), ...mods.map((m) => ({ url: `${base}/mods/${m.slug}`, lastModified: new Date(m.updated_at.replace(" ", "T") + "Z") }))];
}
