/** Fast parallel fetcher. npm run fetch [--only steam,modrinth,github,factorio,umod] [--fresh] [--steam-apps N] [--modrinth N]
 *  Public APIs only, per-host rate limits, retries with backoff, responses cached on disk (data/cache), output appended in big chunks to
 *  data/batch/generated/*.jsonl. A rerun resumes: cached responses and records already written are skipped. --fresh ignores the cache and rewrites the output. */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFile } from "node:child_process";
import { toPlain, clean, categorize, slugify, sleep, ROOT, UA } from "../import/common";

const args = process.argv.slice(2), flag = (n: string) => args.includes("--" + n), opt = (n: string, d: number) => { const i = args.indexOf("--" + n); return i >= 0 ? Number(args[i + 1]) || d : d; };
const FRESH = flag("fresh"), ONLY = (() => { const i = args.indexOf("--only"); return i >= 0 ? args[i + 1].split(",") : []; })();
const OUT = path.join(ROOT, "data/batch/generated"), CACHE = path.join(ROOT, "data/cache"); fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(CACHE, { recursive: true });
const stats = { requests: 0, cached: 0, retries: 0, failed: 0 };

// ---------- http with cache, per-host rate limit, retries ----------
const last = new Map<string, number>();
const GAP: Record<string, number> = { "store.steampowered.com": 1000, "steamcommunity.com": 220, "api.steampowered.com": 200, "api.modrinth.com": 200, "mods.factorio.com": 80, "umod.org": 250, github: 90, ghsearch: 2300 };
async function slot(host: string) { const now = Date.now(), t = Math.max(now, (last.get(host) || 0) + (GAP[host] ?? 100)); last.set(host, t); if (t > now) await sleep(t - now); }
const keyFile = (k: string) => { const h = crypto.createHash("sha1").update(k).digest("hex"); return path.join(CACHE, h.slice(0, 2), h + ".txt"); };
const MISSING = "\u0000missing";
function fromCache(k: string): string | null | undefined { const f = keyFile(k); if (FRESH || !fs.existsSync(f)) return undefined; stats.cached++; const t = fs.readFileSync(f, "utf8"); return t === MISSING ? null : t; }
function toCache(k: string, v: string | null) { const f = keyFile(k); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, v ?? MISSING); }
async function http(url: string, o: { method?: string; body?: string; headers?: Record<string, string> } = {}): Promise<string | null> {
  const k = (o.method || "GET") + " " + url + " " + (o.body || ""), c = fromCache(k); if (c !== undefined) return c;
  const host = new URL(url).host;
  for (let i = 0; i < 6; i++) {
    await slot(host); stats.requests++;
    try {
      const r = await fetch(url, { method: o.method, body: o.body, headers: { "User-Agent": UA, ...(o.headers || {}) }, signal: AbortSignal.timeout(30000) });
      if (r.ok) { const t = await r.text(); toCache(k, t); return t; }
      if ([400, 401, 403, 404, 410].includes(r.status)) { toCache(k, null); return null; }
      const ra = Number(r.headers.get("retry-after")) || 0; stats.retries++;
      await sleep(Math.max(ra * 1000, 1500 * 2 ** i) + Math.random() * 500);
    } catch { stats.retries++; await sleep(1200 * 2 ** i + Math.random() * 400); }
  }
  stats.failed++; return null;
}
const jget = async (url: string, o?: Parameters<typeof http>[1]): Promise<any> => { const t = await http(url, o); try { return t ? JSON.parse(t) : null; } catch { return null; } };
function ghApi(p: string, raw = false, search = false): Promise<any> {
  const k = "gh " + raw + " " + p, c = fromCache(k);
  if (c !== undefined) return Promise.resolve(c === null ? null : raw ? c : JSON.parse(c));
  return (async () => {
    for (let i = 0; i < 4; i++) {
      await slot(search ? "ghsearch" : "github"); stats.requests++;
      const out = await new Promise<string | null>((res) => execFile("gh", ["api", ...(raw ? ["-H", "Accept: application/vnd.github.raw"] : []), p], { maxBuffer: 64e6 }, (e, so, se) => res(e ? (/404|403|451/.test(String(se)) && !/rate limit/i.test(String(se)) ? "\0" : null) : so)));
      if (out === "\0") { toCache(k, null); return null; }
      if (out !== null) { toCache(k, out); return raw ? out : JSON.parse(out); }
      stats.retries++; await sleep(4000 * 2 ** i);
    }
    stats.failed++; return null;
  })();
}
async function pool<T>(items: T[], n: number, fn: (x: T, i: number) => Promise<void>) {
  let i = 0; await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; try { await fn(items[k], k); } catch (e) { stats.failed++; console.error("task failed:", (e as Error).message); } } }));
}

// ---------- output ----------
function sink(name: string) {
  const f = path.join(OUT, name + ".jsonl"), seen = new Set<string>();
  if (FRESH && fs.existsSync(f)) fs.rmSync(f);
  if (fs.existsSync(f)) for (const l of fs.readFileSync(f, "utf8").split("\n")) { try { const r = JSON.parse(l); seen.add(r.type + ":" + (r.slug || r.origin + ":" + r.originId)); } catch {} }
  return { seen, write: (rs: any[]) => { if (rs.length) fs.appendFileSync(f, rs.map((r) => JSON.stringify(r)).join("\n") + "\n"); } };
}
const hue = (s: string) => parseInt(Buffer.from(s).reduce((a, c) => (a * 31 + c) % 100003, 7).toString(), 10) % 360;
const known = new Set<string>();
for (const f of fs.readdirSync(path.join(ROOT, "data/catalog"))) known.add(f.replace(/\.json$/, ""));
for (const g of JSON.parse(fs.readFileSync(path.join(ROOT, "data/catalog.json"), "utf8")).games) known.add(g.slug);
const cdn = (id: number) => `https://cdn.akamai.steamstatic.com/steam/apps/${id}`;
const head = async (u: string) => { await slot("cdn"); try { return (await fetch(u, { method: "HEAD", headers: { "User-Agent": UA } })).ok; } catch { return false; } };
const strip = (s: string) => clean(String(s || "").replace(/<[^>]+>/g, "").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&#?\w+;/g, ""));

async function steamGameRecord(slug: string, name: string, app: number, extra: { loaders: string[]; versions: string[] }) {
  const d = (await jget(`https://store.steampowered.com/api/appdetails?appids=${app}&l=en`))?.[app]?.data;
  const hero = (await head(`${cdn(app)}/library_hero.jpg`)) ? `${cdn(app)}/library_hero.jpg` : `${cdn(app)}/header.jpg`;
  const icon = (await head(`${cdn(app)}/library_600x900.jpg`)) ? `${cdn(app)}/library_600x900.jpg` : `${cdn(app)}/header.jpg`;
  return { game: { type: "game", slug, name, tagline: (d && strip(d.short_description).slice(0, 200)) || `Community mods for ${name}.`, genre: d?.genres?.[0]?.description || "Game", hue: hue(slug), loaders: extra.loaders, versions: extra.versions, icon, banner: hero, credit: "Official store artwork, property of its respective owners.", official: `https://store.steampowered.com/app/${app}` }, name: d?.name as string | undefined };
}

// ---------- Steam Workshop: games come from the Steam store list "has Steam Workshop" (category2=30) ----------
const BB = (s: string) => s.replace(/\[url=([^\]]+)\]([^\[]*)\[\/url\]/gi, "[$2]($1)").replace(/\[h\d\]/gi, "\n## ").replace(/\[\/h\d\]/gi, "\n").replace(/\[\/?b\]/gi, "**").replace(/\[\/?[a-z*]+(=[^\]]*)?\]/gi, "\n").replace(/\n{3,}/g, "\n\n");
const SKIP_TITLE = /wallpaper engine|soundtrack|dedicated server|\bsdk\b|\bdlc\b|demo\b|season pass|expansion|bundle|playtest|\bpack\b|artbook|authoring tools?$/i;
async function steam(maxApps: number, skipApps: Set<number>) {
  const s = sink("steam2"), prof: Record<string, { name: string; avatar: string | null }> = {};
  const apps: { id: number; title: string }[] = [];
  for (let start = 0; apps.length < maxApps * 1.6 && start < 3000; start += 100) {
    const j = await jget(`https://store.steampowered.com/search/results/?query&category2=30&json=1&count=100&start=${start}&infinite=1&cc=us&l=en`); if (!j?.results_html) break;
    for (const row of String(j.results_html).split("data-ds-appid=\"").slice(1)) { const id = /^(\d+)"/.exec(row)?.[1], t = /class="title">([^<]*)</.exec(row)?.[1]; if (id && t) apps.push({ id: Number(id), title: strip(t) }); }
  }
  const todo = apps.filter((a) => !skipApps.has(a.id) && !SKIP_TITLE.test(a.title) && !known.has(slugify(a.title))).slice(0, Math.ceil(maxApps * 1.5));
  console.log(`steam: ${apps.length} workshop games listed, ${todo.length} candidates`); let kept = 0;
  await pool(todo, 6, async (a) => {
    if (kept >= maxApps) return;
    const slugG = slugify(a.title.replace(/[™®]/g, "")); if (s.seen.has("game:" + slugG)) return;
    const ids = new Set<string>();
    for (let p = 1; p <= 2 && ids.size < 24; p++) { const html = await http(`https://steamcommunity.com/workshop/browse/?appid=${a.id}&browsesort=trend&section=readytouseitems&days=-1&actualsort=trend&p=${p}`, { headers: { "User-Agent": "Mozilla/5.0 modplatform-importer/1.0" } }); for (const m of (html || "").matchAll(/sharedfiles\/filedetails\/\?id=(\d+)/g)) ids.add(m[1]); }
    if (ids.size < 5) return;
    const list = [...ids].slice(0, 30), form = new URLSearchParams({ itemcount: String(list.length) }); list.forEach((id, i) => form.set(`publishedfileids[${i}]`, id));
    const r = await jget("https://api.steampowered.com/ISteamRemoteStorage/GetPublishedFileDetails/v1/", { method: "POST", body: form.toString(), headers: { "Content-Type": "application/x-www-form-urlencoded" } });
    const items = ((r?.response?.publishedfiledetails || []) as any[]).filter((x) => x.result === 1 && x.preview_url && x.title && !x.banned && x.visibility === 0 && !x.maybe_inappropriate_sex && Number(x.lifetime_subscriptions) > 20).sort((p, q) => q.lifetime_subscriptions - p.lifetime_subscriptions).slice(0, 12);
    if (items.length < 5) return;
    const { game, name } = await steamGameRecord(slugG, clean(a.title.replace(/[™®]/g, "")), a.id, { loaders: ["Workshop"], versions: ["Latest"] });
    if (name && slugify(name.replace(/[™®]/g, "")) !== slugG) { /* Steam list title and store name differ slightly: keep the list title as slug, store name as display */ game.name = clean(name.replace(/[™®]/g, "")); }
    const mods: any[] = [];
    for (const x of items) {
      if (!prof[x.creator]) { const xml = (await http(`https://steamcommunity.com/profiles/${x.creator}/?xml=1`)) || ""; prof[x.creator] = { name: clean(/<steamID><!\[CDATA\[(.*?)\]\]>/.exec(xml)?.[1] || "") || "Steam user " + String(x.creator).slice(-6), avatar: /<avatarFull><!\[CDATA\[(.*?)\]\]>/.exec(xml)?.[1] || null }; }
      const pr = prof[x.creator], t = clean(x.title), tags = (x.tags || []).map((g: any) => String(g.tag)).slice(0, 6), desc = BB(String(x.description || ""));
      const url = `https://steamcommunity.com/sharedfiles/filedetails/?id=${x.publishedfileid}`, upd = new Date(x.time_updated * 1000).toISOString();
      mods.push({ type: "mod", origin: "steam", originId: x.publishedfileid, gameSlug: slugG, name: t.slice(0, 80), summary: clean(String(x.description || t).replace(/\[[^\]]*\]/g, " ").replace(/\s+/g, " ")).slice(0, 190) || t, description: toPlain(desc || t, 3000), category: categorize(t + " " + tags.join(" ") + " " + String(x.description).slice(0, 300)), tags,
        author: { name: pr.name, url: `https://steamcommunity.com/profiles/${x.creator}`, avatar: pr.avatar }, license: "See Workshop page", originUrl: url, sourceUrl: "", issuesUrl: "", icon: x.preview_url, gallery: [], downloads: Number(x.lifetime_subscriptions) || 0, followers: Number(x.favorited) || 0,
        created: new Date(x.time_created * 1000).toISOString(), updated: upd, versions: [{ version: upd.slice(0, 10), channel: "release", gameVersions: ["Latest"], loaders: ["Workshop"], changelog: "Steam Workshop items update in place. Open the Workshop page to subscribe.", externalUrl: url, fileName: "workshop-item", size: Number(x.file_size) || 0, downloads: Number(x.lifetime_subscriptions) || 0, created: upd }] });
    }
    kept++; s.write([game, ...mods]); s.seen.add("game:" + slugG); console.log(`steam ${kept}/${maxApps} ${game.name} (${mods.length})`);
  });
}

// ---------- Modrinth (Minecraft), bulk endpoints: 4 requests per 100 projects ----------
async function modrinth(count: number, startOffset: number) {
  const s = sink("modrinth2"), A = "https://api.modrinth.com/v2"; let done = 0;
  const TYPES: [string, string | undefined][] = [["mod", undefined], ["shader", "Graphics"], ["resourcepack", "Graphics"], ["datapack", "Gameplay"], ["plugin", "Utility"]];
  for (const [type, hint] of TYPES) {
    const want = type === "mod" ? count : Math.round(count / 10); let got = 0;
    for (let off = type === "mod" ? startOffset : 0; got < want; off += 100) {
      const hits = (await jget(`${A}/search?limit=100&offset=${off}&index=downloads&facets=${encodeURIComponent(JSON.stringify([[`project_type:${type}`]]))}`))?.hits as any[] | undefined; if (!hits?.length) break;
      const fresh = hits.filter((h) => !s.seen.has("mod:modrinth:" + h.project_id)); got += hits.length; if (!fresh.length) continue;
      const projects: any[] = (await jget(`${A}/projects?ids=${encodeURIComponent(JSON.stringify(fresh.map((h) => h.project_id)))}`)) || [];
      const vids = projects.flatMap((p) => (p.versions || []).slice(-3).reverse()), versions: any[] = [];
      for (let i = 0; i < vids.length; i += 100) versions.push(...((await jget(`${A}/versions?ids=${encodeURIComponent(JSON.stringify(vids.slice(i, i + 100)))}`)) || []));
      const names = [...new Set(fresh.map((h) => h.author))], users = new Map<string, any>();
      for (let i = 0; i < names.length; i += 100) for (const u of (await jget(`${A}/users?ids=${encodeURIComponent(JSON.stringify(names.slice(i, i + 100)))}`)) || []) users.set(u.username.toLowerCase(), u);
      const rows: any[] = [];
      for (const p of projects) {
        const h = fresh.find((x) => x.project_id === p.id), vs = versions.filter((v) => v.project_id === p.id).sort((a, b) => +new Date(b.date_published) - +new Date(a.date_published)).slice(0, 3); if (!h || !vs.length) continue;
        const u = users.get(String(h.author).toLowerCase()), gal = [...(p.gallery || [])].sort((a: any, b: any) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0)).slice(0, 1).map((g: any) => g.url);
        const lic = p.license?.id && p.license.id !== "LicenseRef-All-Rights-Reserved" ? p.license.id : p.license?.name || "See source";
        rows.push({ type: "mod", origin: "modrinth", originId: p.id, gameSlug: "minecraft", name: clean(p.title).slice(0, 80), summary: clean(p.description).slice(0, 200), description: toPlain(p.body || p.description, 3000), category: categorize(p.title + " " + p.description + " " + (p.categories || []).join(" "), p.categories?.includes("library") ? "Library" : hint), tags: (p.categories || []).slice(0, 6),
          author: { name: h.author, url: `https://modrinth.com/user/${h.author}`, avatar: u?.avatar_url || null }, license: lic, originUrl: `https://modrinth.com/${type === "plugin" ? "plugin" : type}/${p.slug}`, sourceUrl: p.source_url || "", issuesUrl: p.issues_url || "", icon: p.icon_url || null, gallery: gal, downloads: p.downloads, followers: p.followers, created: p.published, updated: p.updated,
          versions: vs.map((v: any) => { const f = v.files.find((x: any) => x.primary) || v.files[0]; return { version: String(v.version_number).slice(0, 30), channel: v.version_type, gameVersions: (v.game_versions as string[]).filter((x) => /^\d{1,2}\.\d+(\.\d+)?$/.test(x)).slice(-6), loaders: (v.loaders || []).slice(0, 6).map((l: string) => l[0].toUpperCase() + l.slice(1)), changelog: toPlain(v.changelog || "", 800), externalUrl: f.url, fileName: f.filename, size: f.size, downloads: v.downloads, created: v.date_published }; }) });
      }
      s.write(rows); rows.forEach((r) => s.seen.add("mod:modrinth:" + r.originId)); done += rows.length; console.log(`modrinth ${type} +${rows.length} (total ${done})`);
    }
  }
}

// ---------- Factorio mod portal (official public API) ----------
async function factorio(count: number) {
  const s = sink("factorio"); const list: any[] = [];
  for (let page = 1; list.length < count; page++) { const j = await jget(`https://mods.factorio.com/api/mods?page_size=100&page=${page}&sort=downloads_count&sort_order=desc&hide_deprecated=true`); if (!j?.results?.length) break; list.push(...j.results); }
  const rows: any[] = [];
  await pool(list.slice(0, count).filter((m) => !s.seen.has("mod:factorio:" + m.name)), 8, async (m) => {
    const f = await jget(`https://mods.factorio.com/api/mods/${encodeURIComponent(m.name)}/full`); if (!f?.releases?.length || !f.thumbnail) return;
    const rel = [...f.releases].sort((a: any, b: any) => +new Date(b.released_at) - +new Date(a.released_at)).slice(0, 3), page = `https://mods.factorio.com/mod/${encodeURIComponent(m.name)}`;
    const lic = f.license?.title || f.license?.name || "See mod portal page", img = (f.images || []).slice(0, 1).map((i: any) => i.url).filter(Boolean);
    rows.push({ type: "mod", origin: "factorio", originId: m.name, gameSlug: "factorio", name: clean(f.title).slice(0, 80), summary: clean(f.summary || "").slice(0, 200) || clean(f.title), description: toPlain(f.description || f.summary || f.title, 3000), category: categorize(f.title + " " + (f.summary || "") + " " + (f.tags || []).join(" ")), tags: (f.tags || []).slice(0, 6).concat(f.category ? [f.category] : []).slice(0, 6),
      author: { name: f.owner, url: `https://mods.factorio.com/user/${encodeURIComponent(f.owner)}`, avatar: null }, license: String(lic).slice(0, 80), originUrl: page, sourceUrl: /^https:\/\/(github|gitlab)\.com/.test(f.source_url || "") ? f.source_url : f.github_path ? `https://github.com/${f.github_path}` : "", issuesUrl: "", icon: "https://assets-mod.factorio.com" + f.thumbnail.replace(/\.thumb\.png$/, ".thumb.png"), gallery: img, downloads: f.downloads_count || 0, followers: 0, created: f.created_at, updated: f.updated_at || rel[0].released_at,
      versions: rel.map((r: any) => ({ version: String(r.version).slice(0, 30), channel: "release", gameVersions: [r.info_json?.factorio_version || "Latest"], loaders: ["Factorio mod portal"], changelog: "", externalUrl: page, fileName: r.file_name || "mod.zip", size: r.file_size || 0, downloads: r.downloads_count || 0, created: r.released_at })) });
  });
  const gameRow = known.has("factorio") ? [] : [(await steamGameRecord("factorio", "Factorio", 427520, { loaders: ["Factorio mod portal"], versions: ["2.0", "1.1"] })).game];
  s.write([...gameRow, ...rows]); console.log("factorio mods", rows.length);
}

// ---------- uMod (public JSON search; plugin pages link back to uMod) ----------
async function umod(pages: number) {
  const s = sink("umod2"), rows: any[] = [];
  for (let page = 1; page <= pages; page++) {
    const r = await jget(`https://umod.org/plugins/search.json?page=${page}&sort=downloads&sortdir=desc&categories%5B%5D=rust`); if (!r?.data?.length) break;
    await pool((r.data as any[]).filter((p) => p.icon_url && !s.seen.has("mod:umod:" + p.slug)), 6, async (p) => {
      const info = await jget(`https://umod.org/plugins/${p.slug}.json`), up = String(p.latest_release_at).replace(" ", "T") + "Z";
      rows.push({ type: "mod", origin: "umod", originId: p.slug, gameSlug: "rust", name: clean(p.name).slice(0, 80), summary: clean(p.description).slice(0, 200), description: toPlain(info?.description_md || info?.description || p.description, 3000), category: categorize(p.name + " " + p.description + " " + (p.tags_all || "")), tags: String(p.tags_all || "").split(",").map((x: string) => x.trim()).filter(Boolean).slice(0, 6),
        author: { name: p.author, url: `https://umod.org/user/${p.author_id || p.author}`, avatar: p.author_icon_url || null }, license: "See uMod page", originUrl: p.url, sourceUrl: "", issuesUrl: "", icon: p.icon_url, gallery: [], downloads: p.downloads, followers: p.watchers || 0, created: String(p.created_at).replace(" ", "T") + "Z", updated: up,
        versions: [{ version: String(p.latest_release_version || "1.0.0").slice(0, 30), channel: "release", gameVersions: ["Latest"], loaders: ["Oxide"], changelog: "", externalUrl: p.download_url || p.url, fileName: `${String(p.name).replace(/\W+/g, "")}.cs`, size: 0, downloads: p.downloads, created: up }] });
    });
    console.log("umod page", page, rows.length);
  }
  s.write(rows);
}

// ---------- GitHub topics per game ----------
// slug, steam appid, topics, loader label, minimum stars
const GH: [string, number, string[], string, number][] = [
  ["hogwarts-legacy", 990080, ["hogwarts-legacy", "hogwartslegacy", "hogwarts-legacy-mod", "hogwarts-legacy-mods", "hogwarts-legacy-modding"], "Unreal Engine mod", 0],
  ["grand-theft-auto-v", 271590, ["gta5-mod", "gtav-mod", "gta-v-mod", "scripthookvdotnet", "gta5-mods", "fivem", "gtav", "gta5"], "Script Hook V", 8],
  ["the-witcher-3-wild-hunt", 292030, ["witcher3-mod", "witcher3", "the-witcher-3", "witcher-3-mod", "witcher3-modding"], "Script Merger", 2],
  ["palworld", 1623730, ["palworld-mod", "palworld", "palworld-mods", "palworld-modding", "palworld-server"], "UE4SS", 4],
  ["cities-skylines-ii", 949230, ["cities-skylines-2", "cities-skylines-ii", "cities-skylines2", "cities-skylines-2-mod", "cities-skylines-ii-mod", "cities-skylines-ii-mods"], "BepInEx", 1],
  ["starfield", 1716740, ["starfield-mod", "starfield", "starfield-mods", "starfield-modding", "sfse"], "SFSE", 2],
  ["red-dead-redemption-2", 1174180, ["rdr2-mod", "rdr2", "red-dead-redemption-2", "rdr2-mods", "redm"], "Script Hook RDR2", 4],
  ["kerbal-space-program", 220200, ["kerbal-space-program", "ksp-mod", "ksp", "kerbalspaceprogram", "kerbal-space-program-mod", "ksp-mods"], "KSP mod", 3],
  ["hades", 1145360, ["hades-mod", "hades-modding", "supergiant-hades", "hades-game", "hadesmodding"], "Mod Importer", 1],
  ["lethal-company", 1966720, ["lethal-company-mod", "lethal-company", "lethalcompany", "lethal-company-mods", "lethalcompany-mod"], "BepInEx", 2],
  ["content-warning", 2881650, ["content-warning-mod", "content-warning", "contentwarning", "contentwarning-mod"], "BepInEx", 0],
  ["skyrim", 489830, ["skyrim-se-mod", "skyrim-special-edition", "skyrim-mod", "skse64", "skyrimse", "skyrim-vr", "creation-kit"], "SKSE", 5],
  ["fallout-4", 377160, ["fallout4-mod", "fallout-4", "f4se", "fallout4mod", "fallout4-modding"], "F4SE", 4],
  ["stardew-valley", 413150, ["stardew-valley-mod", "smapi", "stardewvalley", "stardew-mod", "stardew-valley-mods", "smapi-mod"], "SMAPI", 4],
  ["cyberpunk-2077", 1091500, ["cyberpunk2077-mod", "red4ext", "cyberpunk2077", "cyberpunk-2077", "redscript", "cyber-engine-tweaks", "redmod"], "RED4ext", 4],
  ["baldurs-gate-3", 1086940, ["bg3-mod", "bg3", "baldursgate3", "baldurs-gate-3", "bg3-modding"], "Script Extender", 3],
  ["elden-ring", 1245620, ["elden-ring", "eldenring", "elden-ring-mod", "elden-ring-modding", "eldenring-mod"], "Mod Engine", 6],
  ["terraria", 105600, ["tmodloader", "terraria-mod", "terraria", "terraria-mods", "tmodloader-mod"], "tModLoader", 4],
  ["valheim", 892970, ["valheim-mod", "valheim", "valheim-mods", "valheim-modding"], "BepInEx", 3],
  ["mount-blade-ii-bannerlord", 261550, ["bannerlord-mod", "bannerlord", "mount-and-blade-2", "mount-blade-ii-bannerlord", "bannerlord-mods"], "Bannerlord mod", 3],
  ["no-mans-sky", 275850, ["no-mans-sky", "nomanssky", "no-mans-sky-mod", "nms-mod"], "NMS mod", 3],
  ["fallout-new-vegas", 22380, ["fallout-new-vegas", "falloutnv", "fnv", "nvse", "fallout-nv-mod"], "NVSE", 3],
  ["fallout-3", 22370, ["fallout-3", "fallout3", "fose", "fallout3-mod"], "FOSE", 1],
  ["oblivion", 22330, ["oblivion", "oblivion-mod", "obse", "tes4", "elder-scrolls-oblivion"], "OBSE", 2],
  ["morrowind", 22320, ["morrowind", "openmw", "tes3", "morrowind-mod", "mwse"], "MWSE", 8],
  ["dark-souls-iii", 374320, ["dark-souls-3", "darksouls3", "dark-souls-iii", "ds3-mod", "ds3"], "Mod Engine", 2],
  ["sekiro-shadows-die-twice", 814380, ["sekiro", "sekiro-mod", "sekiro-modding"], "Mod Engine", 1],
  ["risk-of-rain-2", 632360, ["risk-of-rain-2", "ror2", "risk-of-rain-2-mod", "ror2-mod"], "BepInEx", 2],
  ["hollow-knight", 367520, ["hollow-knight", "hollowknight", "hollow-knight-mod", "hollow-knight-modding"], "Modding API", 2],
  ["celeste", 504230, ["celeste", "celeste-mod", "everest", "celeste-modding"], "Everest", 3],
  ["among-us", 945360, ["among-us", "amongus", "among-us-mod"], "BepInEx", 8],
  ["beat-saber", 620980, ["beat-saber", "beatsaber", "beat-saber-mod", "beatsaber-mod"], "BSIPA", 3],
  ["space-engineers", 244850, ["space-engineers", "spaceengineers", "space-engineers-mod"], "Plugin Loader", 3],
  ["dragon-age-origins", 47810, ["dragon-age", "dragon-age-origins", "dragonage"], "DAO mod", 1],
  ["mass-effect-legendary-edition", 1328670, ["mass-effect", "masseffect", "mass-effect-legendary-edition", "me3tweaks"], "ME3Tweaks", 2],
  ["monster-hunter-world", 582010, ["monster-hunter-world", "monsterhunterworld", "mhw", "mhw-mod"], "Stracker's Loader", 2],
  ["resident-evil-4", 2050650, ["resident-evil-4", "re4", "re4r", "resident-evil-4-remake"], "REFramework", 1],
  ["dark-souls-remastered", 570940, ["dark-souls-remastered", "darksouls", "dark-souls", "dsr"], "Dark Souls Mod Engine", 2],
  ["halo-the-master-chief-collection", 976730, ["halo-mcc", "halo-the-master-chief-collection", "halo-infinite", "halo-mod"], "Halo mod", 2],
  ["half-life-2", 220, ["half-life-2", "halflife2", "half-life-2-mod", "source-engine"], "Source mod", 8],
  ["doom-eternal", 782330, ["doom-eternal", "doometernal", "doom-eternal-mod"], "DOOM mod", 1],
  ["factorio", 427520, [], "Factorio mod portal", 0],
];
// Topics like "among-us" also hold clones of the game itself; only keep repositories that describe themselves as a mod, plugin, tool or similar.
const MODLIKE = /\b(mods?|modding|plugins?|patch(es)?|loader|extender|trainer|framework|tweaks?|overhaul|addons?|add-ons?|tools?|editor|launcher|manager|script(s|ing)?|hook|mapper|sdk|api|library|fix(es)?|reshade|skins?|textures?|translation|randomi[sz]er|cheat|plugin)\b|[-_]mod\b|mod[-_]/i;
// Repositories that only exist to sell or bait "free download / premium / crack" installers are never listed.
const BAIT = /premium|deluxe|setup|crack|free download|torrent|repack|activator|keygen|unlock(er)?\b|full version|download free|license key|serial/i;
const dash = /[—–]/g;
const IMG_BAD = /shields\.io|badge|\.svg(\?|$)|buymeacoffee|ko-fi|patreon|workflows|actions\/|img\.youtube|discord|paypal|\.ico(\?|$)|visitor|star-history|sponsor|\.gif(\?|$)/i;
function readmeImages(md: string, repo: string, branch: string) {
  const urls: string[] = []; for (const m of md.matchAll(/!\[[^\]]*\]\(\s*<?([^)\s>]+)|<img[^>]+src=["']([^"']+)["']/gi)) urls.push(m[1] || m[2]);
  return [...new Set(urls)].filter((u) => !IMG_BAD.test(u)).map((u) => (/^https?:/.test(u) ? u : u.startsWith("//") ? "https:" + u : `https://raw.githubusercontent.com/${repo}/${branch}/${u.replace(/^\.?\//, "")}`)).filter((u) => u.startsWith("https://"));
}
async function github(perGame: number) {
  const s = sink("github2"); let total = 0;
  const games = GH.filter((g) => g[2].length);
  // searches are serialized by the rate limiter (30 per minute); repository details run in parallel
  const searches = games.map(async ([slug, app, topics, loader, stars]) => {
    const found = new Map<string, any>(); const qs = topics.map((t) => `topic:${t}`).concat(topics.slice(0, 2).map((t) => `"${t.replace(/-/g, " ")}" in:name,description`));
    for (const q of qs) { const r = await ghApi(`search/repositories?q=${encodeURIComponent(q + ` stars:>=${stars} archived:false fork:false`)}&sort=stars&per_page=60`, false, true); for (const it of r?.items || []) if (it.description && !found.has(it.full_name)) found.set(it.full_name, it); }
    const repos = [...found.values()].filter((r) => !BAIT.test(`${r.name} ${r.description}`) && MODLIKE.test(`${r.name} ${r.description} ${(r.topics || []).join(" ")}`)).sort((a, b) => b.stargazers_count - a.stargazers_count).slice(0, perGame), rows: any[] = [];
    await pool(repos.filter((r) => !s.seen.has("mod:github:" + r.full_name)), 8, async (r) => {
      const full: string = r.full_name, [owner, name] = full.split("/"), readme = (await ghApi(`repos/${full}/readme`, true)) || "", rels = ((await ghApi(`repos/${full}/releases?per_page=5`)) || []).filter((x: any) => !x.draft);
      const imgs = readmeImages(readme, full, r.default_branch), text = `${r.name} ${r.description} ${(r.topics || []).join(" ")}`;
      let vs = rels.map((x: any) => { const a = (x.assets || [])[0]; return { version: String(x.tag_name).slice(0, 30), channel: x.prerelease ? "beta" : "release", gameVersions: ["Latest"], loaders: [loader], changelog: toPlain(x.body || "", 1200), externalUrl: a?.browser_download_url || x.html_url, fileName: a?.name || `${name}.zip`, size: a?.size || 0, downloads: a?.download_count || 0, created: x.published_at || x.created_at }; });
      vs = vs.filter((v: any, i: number, a: any[]) => a.findIndex((x) => x.version === v.version) === i);
      if (!vs.length) vs = [{ version: String(r.default_branch).slice(0, 30), channel: "release", gameVersions: ["Latest"], loaders: [loader], changelog: "No tagged releases. This links to the project page.", externalUrl: r.html_url, fileName: `${name}.zip`, size: 0, downloads: 0, created: r.pushed_at }];
      const avatar = `https://github.com/${owner}.png?size=128`;
      rows.push({ type: "mod", origin: "github", originId: full, gameSlug: slug, name: clean(r.name.replace(/[-_]+/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase())).slice(0, 80), summary: clean(r.description).slice(0, 200), description: toPlain(readme || r.description, 3000), category: categorize(text), tags: (r.topics || []).slice(0, 6),
        author: { name: owner, url: `https://github.com/${owner}`, avatar }, license: r.license?.spdx_id && r.license.spdx_id !== "NOASSERTION" ? r.license.spdx_id : "See repository", originUrl: r.html_url, sourceUrl: r.html_url, issuesUrl: r.has_issues ? r.html_url + "/issues" : "", icon: imgs[0] || avatar, gallery: imgs.slice(0, 2), downloads: vs.reduce((n: number, v: any) => n + v.downloads, 0), followers: r.stargazers_count, created: r.created_at, updated: r.pushed_at, versions: vs });
    });
    let gameRow: any[] = [];
    if (rows.length && !known.has(slug)) { const g = await steamGameRecord(slug, GAME_NAME[slug] || slug, app, { loaders: [loader], versions: ["Latest"] }); gameRow = [g.game]; if (g.name) g.game.name = clean(g.name.replace(/[™®]/g, "")); }
    s.write([...gameRow, ...rows]); total += rows.length; console.log(`github ${slug}: ${rows.length} mods of ${found.size} repos found`);
  });
  await Promise.all(searches); console.log("github total", total);
}
const GAME_NAME: Record<string, string> = Object.fromEntries(GH.map((g) => [g[0], g[0].replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())]));

(async () => {
  const t0 = Date.now(), want = (n: string) => !ONLY.length || ONLY.includes(n);
  const skipApps = new Set(GH.map((g) => g[1])), run: [string, () => Promise<void>][] = [
    ["steam", () => steam(opt("steam-apps", 330), skipApps)], ["modrinth", () => modrinth(opt("modrinth", 1500), 760)], ["github", () => github(opt("github", 40))], ["factorio", () => factorio(opt("factorio", 300))], ["umod", () => umod(opt("umod", 8))],
  ];
  await Promise.all(run.filter(([n]) => want(n)).map(async ([n, f]) => { try { await f(); } catch (e) { console.error(`source ${n} failed, continuing:`, (e as Error).message); } }));
  console.log(`fetch done in ${((Date.now() - t0) / 1000).toFixed(0)}s`, stats);
})();
void dash;
