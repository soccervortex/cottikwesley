import { gh, saveImage, toPlain, clean, categorize, slugify, getJson } from "./common";
import type { CMod } from "./types";
import type { GameCfg } from "./games";

const BAD = /shields\.io|badge|\.svg(\?|$)|buymeacoffee|ko-fi|patreon|githubusercontent\.com\/.*\/(workflows|actions)|github\.com\/.*\/workflows|img\.youtube|discord|paypal|\.ico(\?|$)|visitor|star-history|sponsor/i;
function imageUrls(md: string, repo: string, branch: string, dir = ""): string[] {
  const urls: string[] = [];
  for (const m of md.matchAll(/!\[[^\]]*\]\(\s*<?([^)\s>]+)|<img[^>]+src=["']([^"']+)["']/gi)) urls.push(m[1] || m[2]);
  return [...new Set(urls)].filter((u) => !BAD.test(u)).map((u) => (/^https?:/.test(u) ? u : u.startsWith("//") ? "https:" + u : `https://raw.githubusercontent.com/${repo}/${branch}/${u.replace(/^\.?\//, "")}`));
}
export async function importGithub(game: GameCfg, topics: string[], n: number, minStars = 15): Promise<CMod[]> {
  const seen = new Map<string, any>();
  for (const t of topics) {
    const q = encodeURIComponent((t.includes(":") ? t : `topic:${t}`) + ` stars:>=${minStars} archived:false fork:false`);
    const r = gh<{ items: any[] }>(`search/repositories?q=${q}&sort=stars&per_page=40`);
    for (const it of r?.items || []) if (it.description && !seen.has(it.full_name)) seen.set(it.full_name, it);
    await new Promise((r) => setTimeout(r, 2200));
  }
  const repos = [...seen.values()].sort((a, b) => b.stargazers_count - a.stargazers_count);
  const out: CMod[] = [];
  for (const r of repos) {
    if (out.length >= n) break;
    const full: string = r.full_name, [owner, name] = full.split("/"), dir = `media/mods/gh-${slugify(full)}`;
    const readme = gh<string>(`repos/${full}/readme`, true) || "";
    const text = `${r.name} ${r.description} ${(r.topics || []).join(" ")} ${readme.slice(0, 1500)}`;
    const gallery: string[] = [];
    for (const u of imageUrls(readme, full, r.default_branch)) { if (gallery.length >= 3) break; const g = await saveImage(u, `${dir}/g${gallery.length}`, { w: 1000, min: 320 }); if (g) gallery.push(g); }
    let icon: string | null = null;
    if (gallery.length) icon = await saveImage(imageUrls(readme, full, r.default_branch).find((u) => BAD.test(u) === false)!, `${dir}/icon`, { w: 256, h: 256 });
    const avatar = await saveImage(`https://github.com/${owner}.png?size=128`, `media/authors/gh-${slugify(owner)}`, { w: 128, h: 128 });
    icon ??= avatar ? await saveImage(`https://github.com/${owner}.png?size=256`, `${dir}/icon`, { w: 256, h: 256 }) : null;
    const rels = (gh<any[]>(`repos/${full}/releases?per_page=6`) || []).filter((x) => !x.draft);
    let vs = rels.map((x) => { const a = (x.assets || [])[0]; return { version: String(x.tag_name).slice(0, 30), channel: x.prerelease ? "beta" : "release", gameVersions: ["Latest"], loaders: [detect(game, text)], changelog: toPlain(x.body || "", 1200), externalUrl: a?.browser_download_url || x.html_url, fileName: a?.name || `${name}-${x.tag_name}.zip`, size: a?.size || 0, downloads: (x.assets || []).reduce((s: number, y: any) => s + (y.download_count || 0), 0), created: x.published_at || x.created_at }; });
    vs = vs.filter((v, i, a) => a.findIndex((x) => x.version === v.version) === i);
    if (!vs.length) vs = [{ version: r.default_branch, channel: "release", gameVersions: ["Latest"], loaders: [detect(game, text)], changelog: "No tagged releases. This links to the project page.", externalUrl: r.html_url, fileName: `${name}.zip`, size: 0, downloads: 0, created: r.pushed_at }];
    out.push({ origin: "github", originId: full, gameSlug: game.slug, name: clean(r.name.replace(/[-_]+/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase())), summary: clean(r.description).slice(0, 200), description: toPlain(readme || r.description), category: categorize(text), tags: (r.topics || []).slice(0, 6),
      author: { name: owner, url: `https://github.com/${owner}`, avatar }, license: r.license?.spdx_id && r.license.spdx_id !== "NOASSERTION" ? r.license.spdx_id : "See repository", originUrl: r.html_url, sourceUrl: r.html_url, issuesUrl: r.has_issues ? r.html_url + "/issues" : "",
      icon, gallery, downloads: vs.reduce((s, v) => s + v.downloads, 0), followers: r.stargazers_count, created: r.created_at, updated: r.pushed_at, versions: vs });
    process.stdout.write(`github ${game.slug} ${full}\n`);
  }
  return out;
}
const detect = (g: GameCfg, text: string) => g.detect?.find(([re]) => re.test(text))?.[1] ?? g.loaders[g.loaders.length - 1];
