import { get, getJson, saveImage, toPlain, clean, categorize, slugify, sleep } from "./common";
import type { CMod } from "./types";

/** Rust plugins from uMod (public JSON search). */
export async function importUmod(n: number): Promise<CMod[]> {
  const out: CMod[] = [];
  for (let page = 1; out.length < n && page < 4; page++) {
    const r = await getJson<{ data: any[] }>(`https://umod.org/plugins/search.json?page=${page}&sort=downloads&sortdir=desc&categories%5B%5D=rust`);
    for (const p of r.data) {
      if (out.length >= n) break;
      const dir = `media/mods/umod-${p.slug}`;
      const icon = p.icon_url ? await saveImage(p.icon_url, `${dir}/icon`, { w: 256, h: 256 }) : null;
      if (!icon) continue;
      const avatar = p.author_icon_url ? await saveImage(p.author_icon_url, `media/authors/umod-${slugify(p.author)}`, { w: 128, h: 128 }) : null;
      const info = await getJson<any>(`https://umod.org/plugins/${p.slug}.json`).catch(() => null);
      out.push({ origin: "umod", originId: p.slug, gameSlug: "rust", name: clean(p.name), summary: clean(p.description).slice(0, 200), description: toPlain(info?.description_md || info?.description || p.description), category: categorize(p.name + " " + p.description + " " + (p.tags_all || "")),
        tags: String(p.tags_all || "").split(",").map((s: string) => s.trim()).filter(Boolean).slice(0, 6), author: { name: p.author, url: `https://umod.org/user/${p.author_id || p.author}`, avatar }, license: "See uMod page", originUrl: p.url, sourceUrl: "", issuesUrl: "",
        icon, gallery: [], downloads: p.downloads, followers: p.watchers || 0, created: p.created_at.replace(" ", "T") + "Z", updated: p.latest_release_at.replace(" ", "T") + "Z",
        versions: [{ version: String(p.latest_release_version || "1.0.0").slice(0, 30), channel: "release", gameVersions: ["Latest"], loaders: ["Oxide"], changelog: "", externalUrl: p.download_url || p.url, fileName: `${p.name.replace(/\W+/g, "")}.cs`, size: 0, downloads: p.downloads, created: p.latest_release_at.replace(" ", "T") + "Z" }] });
      process.stdout.write(`umod ${p.slug}\n`); await sleep(150);
    }
  }
  return out;
}

/** Steam Workshop items for one game (public pages plus the keyless GetPublishedFileDetails API). */
export async function importSteam(gameSlug: string, appid: number, loader: string, n: number, version: string): Promise<CMod[]> {
  const ids: string[] = [];
  for (let p = 1; ids.length < n + 12 && p < 5; p++) {
    const html = await (await get(`https://steamcommunity.com/workshop/browse/?appid=${appid}&browsesort=trend&section=readytouseitems&days=-1&p=${p}`, { headers: { "User-Agent": "Mozilla/5.0" } })).text();
    for (const m of html.matchAll(/sharedfiles\/filedetails\/\?id=(\d+)/g)) if (!ids.includes(m[1])) ids.push(m[1]);
  }
  const form = new URLSearchParams({ itemcount: String(ids.length) }); ids.forEach((id, i) => form.set(`publishedfileids[${i}]`, id));
  const r = await getJson<any>("https://api.steampowered.com/ISteamRemoteStorage/GetPublishedFileDetails/v1/", { method: "POST", body: form });
  const items = (r.response.publishedfiledetails as any[]).filter((x) => x.result === 1 && x.preview_url && x.title).sort((a, b) => b.lifetime_subscriptions - a.lifetime_subscriptions);
  const out: CMod[] = [], profiles = new Map<string, { name: string; avatar: string | null }>();
  for (const x of items) {
    if (out.length >= n) break;
    const dir = `media/mods/steam-${x.publishedfileid}`;
    const cover = await saveImage(x.preview_url, `${dir}/g0`, { w: 1000, min: 200 }); if (!cover) continue;
    const icon = await saveImage(x.preview_url, `${dir}/icon`, { w: 256, h: 256 });
    if (!profiles.has(x.creator)) {
      const xml = await (await get(`https://steamcommunity.com/profiles/${x.creator}/?xml=1`)).text().catch(() => "");
      const nm = /<steamID><!\[CDATA\[(.*?)\]\]>/.exec(xml)?.[1] || "Steam user " + String(x.creator).slice(-4), av = /<avatarFull><!\[CDATA\[(.*?)\]\]>/.exec(xml)?.[1];
      profiles.set(x.creator, { name: nm, avatar: av ? await saveImage(av, `media/authors/steam-${x.creator}`, { w: 128, h: 128 }) : null });
    }
    const pr = profiles.get(x.creator)!, tags = (x.tags || []).map((t: any) => t.tag as string).slice(0, 6);
    const desc = String(x.description || "").replace(/\[\/?(h\d|b|i|u|strike|spoiler|quote|code|list|table|tr|td|th|noparse|hr|olist)\]/gi, (m: string) => (/^\[h\d\]$/i.test(m) ? "\n## " : /^\[\/h\d\]$/i.test(m) ? "\n" : /^\[\/?b\]$/i.test(m) ? "**" : "\n")).replace(/\[\*\]/g, "\n- ").replace(/\[url=([^\]]+)\]([^\[]*)\[\/url\]/gi, "[$2]($1)").replace(/\[img\][^\[]*\[\/img\]/gi, "").replace(/\[[^\]]{1,20}\]/g, "");
    const t = x.title as string;
    out.push({ origin: "steam", originId: x.publishedfileid, gameSlug, name: clean(t).slice(0, 80), summary: clean(String(x.description || t).replace(/\[[^\]]*\]/g, " ").replace(/\s+/g, " ")).slice(0, 190) || clean(t), description: toPlain(desc || t), category: categorize(t + " " + tags.join(" ") + " " + x.description?.slice(0, 300)), tags,
      author: { name: pr.name, url: `https://steamcommunity.com/profiles/${x.creator}`, avatar: pr.avatar }, license: "See Workshop page", originUrl: `https://steamcommunity.com/sharedfiles/filedetails/?id=${x.publishedfileid}`, sourceUrl: "", issuesUrl: "",
      icon, gallery: [cover], downloads: Number(x.lifetime_subscriptions) || 0, followers: Number(x.favorited) || 0, created: new Date(x.time_created * 1000).toISOString(), updated: new Date(x.time_updated * 1000).toISOString(),
      versions: [{ version: new Date(x.time_updated * 1000).toISOString().slice(0, 10), channel: "release", gameVersions: [version], loaders: [loader], changelog: "Steam Workshop items update in place. Open the Workshop page for the change notes.", externalUrl: `https://steamcommunity.com/sharedfiles/filedetails/?id=${x.publishedfileid}`, fileName: `${slugify(t)}.workshop`, size: Number(x.file_size) || 0, downloads: Number(x.lifetime_subscriptions) || 0, created: new Date(x.time_updated * 1000).toISOString() }] });
    process.stdout.write(`steam ${gameSlug} ${t}\n`); await sleep(200);
  }
  return out;
}
