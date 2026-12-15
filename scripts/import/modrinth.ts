import { getJson, saveImage, toPlain, clean, categorize, sleep, slugify } from "./common";
import type { CMod } from "./types";
const API = "https://api.modrinth.com/v2";
const CATMAP: Record<string, string> = { library: "Library", utility: "Utility", optimization: "Utility", management: "Utility", storage: "Utility", social: "Utility", economy: "Gameplay", "game-mechanics": "Gameplay", technology: "Gameplay", magic: "Gameplay", adventure: "Gameplay", equipment: "Gameplay", food: "Gameplay", mobs: "Gameplay", transportation: "Gameplay", minigame: "Gameplay", cursed: "Gameplay", worldgen: "Content", decoration: "Content" };
const LOADER: Record<string, string> = { fabric: "Fabric", forge: "Forge", neoforge: "NeoForge", quilt: "Quilt", iris: "Iris", optifine: "OptiFine", vanilla: "Vanilla", canvas: "Canvas" };
const isRelease = (v: string) => /^\d{1,2}\.\d+(\.\d+)?$/.test(v);
export const mcSort = (a: string, b: string) => { const p = (s: string) => s.split(".").map(Number); const [x, y] = [p(a), p(b)]; for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (y[i] || 0) - (x[i] || 0); return 0; };

async function list(type: string, n: number, extra = "") {
  const f = encodeURIComponent(JSON.stringify([[`project_type:${type}`], ...(extra ? [[extra]] : [])]));
  return (await getJson<{ hits: any[] }>(`${API}/search?limit=${n}&index=downloads&facets=${f}`)).hits;
}
export async function importModrinth(): Promise<CMod[]> {
  const hits = [...(await list("mod", 50)), ...(await list("shader", 6))];
  const ids = [...new Set(hits.map((h) => h.project_id))];
  const projects: any[] = [];
  for (let i = 0; i < ids.length; i += 20) projects.push(...(await getJson<any[]>(`${API}/projects?ids=${encodeURIComponent(JSON.stringify(ids.slice(i, i + 20)))}`)));
  const out: CMod[] = [];
  for (const p of projects) {
    const owner = hits.find((h) => h.project_id === p.id)?.author as string | undefined;
    const user = owner ? await getJson<any>(`${API}/user/${owner}`).catch(() => null) : null;
    const versions = await getJson<any[]>(`${API}/project/${p.id}/version`).catch(() => []);
    const dir = `media/mods/modrinth-${p.slug}`;
    const icon = p.icon_url ? await saveImage(p.icon_url, `${dir}/icon`, { w: 256, h: 256 }) : null;
    const gal = [...(p.gallery || [])].sort((a: any, b: any) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || a.ordering - b.ordering).slice(0, 4);
    const gallery: string[] = [];
    for (let i = 0; i < gal.length; i++) { const g = await saveImage(gal[i].raw_url || gal[i].url, `${dir}/g${i}`, { w: 1000, min: 300 }); if (g) gallery.push(g); }
    const avatar = user?.avatar_url ? await saveImage(user.avatar_url, `media/authors/modrinth-${slugify(owner!)}`, { w: 128, h: 128 }) : null;
    const tags: string[] = [...(p.categories || []), ...(p.additional_categories || [])];
    const cat = p.project_type === "shader" ? "Graphics" : CATMAP[(p.categories || []).find((c: string) => c === "library") || (p.categories || []).find((c: string) => CATMAP[c]) || ""] || categorize(p.title + " " + p.description);
    const vs = versions.slice(0, 8).map((v) => {
      const f = v.files.find((x: any) => x.primary) || v.files[0];
      return { version: String(v.version_number).slice(0, 30), channel: v.version_type, gameVersions: (v.game_versions as string[]).filter(isRelease), loaders: (v.loaders as string[]).map((l) => LOADER[l] || l[0].toUpperCase() + l.slice(1)), changelog: toPlain(v.changelog || "", 1500), externalUrl: f?.url || `https://modrinth.com/project/${p.slug}/version/${v.id}`, fileName: f?.filename || `${p.slug}.jar`, size: f?.size || 0, downloads: v.downloads || 0, created: v.date_published };
    }).filter((v, i, a) => a.findIndex((x) => x.version === v.version) === i);
    if (!vs.length) continue;
    const sum = vs.reduce((a, v) => a + v.downloads, 0); vs[0].downloads += Math.max(0, p.downloads - sum);
    out.push({ origin: "modrinth", originId: p.id, gameSlug: "minecraft", name: clean(p.title), summary: clean(p.description).slice(0, 200), description: toPlain(p.body || p.description), category: cat, tags: tags.map((t) => t[0].toUpperCase() + t.slice(1).replace(/-/g, " ")),
      author: { name: owner || "unknown", url: owner ? `https://modrinth.com/user/${owner}` : `https://modrinth.com/mod/${p.slug}`, avatar }, license: p.license?.id || p.license?.name || "See source", originUrl: `https://modrinth.com/${p.project_type}/${p.slug}`,
      sourceUrl: p.source_url || "", issuesUrl: p.issues_url || "", icon, gallery, downloads: p.downloads, followers: p.followers, created: p.published, updated: p.updated, versions: vs });
    process.stdout.write(`modrinth ${p.slug}\n`); await sleep(120);
  }
  return out;
}
