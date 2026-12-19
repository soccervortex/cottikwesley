import { SITE_URL } from "@/lib/site";
import type { MetadataRoute } from "next";
import { listGames, creators } from "@/lib/queries";
import { db } from "@/lib/db";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = SITE_URL;
  const mods = (await db().prepare("SELECT slug,updated_at FROM mods WHERE status='approved' ORDER BY id DESC LIMIT 5000").all()) as { slug: string; updated_at: string }[];
  return [...["", "/games", "/mods", "/creators", "/premium", "/early-creators", "/bounties", "/companion", "/terms", "/privacy", "/dmca"].map((p) => ({ url: base + p })), ...(await listGames()).map((g) => ({ url: `${base}/games/${g.slug}` })), ...(await creators(100)).map((c) => ({ url: `${base}/creators/${c.username}` })), ...mods.map((m) => ({ url: `${base}/mods/${m.slug}`, lastModified: new Date(m.updated_at.replace(" ", "T") + "Z") }))];
}
