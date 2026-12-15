/** Bulk importer. Writes batch files (JSONL) into data/batch/generated/, then load them with: npm run batch:import data/batch/generated
 *  npm run bulk <steam|thunderstore|modrinth> [limit]. Public APIs only, own User-Agent, throttled. Safe to rerun: records already in the output file are skipped. */
import fs from "node:fs";
import path from "node:path";
import { get, getJson, toPlain, clean, categorize, slugify, sleep, ROOT } from "./common";

const OUT = path.join(ROOT, "data/batch/generated"); fs.mkdirSync(OUT, { recursive: true });
const hue = (s: string) => parseInt(Buffer.from(s).reduce((a, c) => (a * 31 + c) % 100003, 7).toString(), 10) % 360;
function sink(name: string) {
  const f = path.join(OUT, name + ".jsonl"), seen = new Set<string>();
  if (fs.existsSync(f)) for (const l of fs.readFileSync(f, "utf8").split("\n")) { try { const r = JSON.parse(l); seen.add(r.type + ":" + (r.slug || r.origin + r.originId)); } catch {} }
  return { seen, write: (r: any) => fs.appendFileSync(f, JSON.stringify(r) + "\n") };
}
const existingSlugs = new Set<string>([...JSON.parse(fs.readFileSync(path.join(ROOT, "data/catalog.json"), "utf8")).games.map((g: any) => g.slug)]);
const J = async (url: string, init?: RequestInit) => { try { await sleep(120); return await getJson<any>(url, init); } catch { return null; } };

/** Resolve a Steam appid from a game name (store search) when the name matches closely. */
async function steamApp(name: string): Promise<number | null> {
  const r = await J(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(name)}&cc=us&l=en`);
  const n = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  return r?.items?.find((i: any) => n(i.name) === n(name) || n(i.name).startsWith(n(name)) || n(name).startsWith(n(i.name)))?.id ?? null;
}
const cdn = (id: number) => `https://cdn.akamai.steamstatic.com/steam/apps/${id}`;
async function exists(url: string) { try { return (await get(url, { method: "HEAD" })).ok; } catch { return false; } }
async function gameRecord(slug: string, name: string, app: number | null, extra: { tagline?: string; genre?: string; official?: string; loaders: string[]; versions: string[] }) {
  let tagline = extra.tagline || "", genre = extra.genre || "", official = extra.official || "";
  if (app) {
    const d = (await J(`https://store.steampowered.com/api/appdetails?appids=${app}&l=en`))?.[app]?.data;
    if (d) { tagline = clean(String(d.short_description || "").replace(/<[^>]+>/g, "").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&#?\w+;/g, "")).slice(0, 200) || tagline; genre = d.genres?.[0]?.description || genre; official = /^https:\/\//.test(d.website || "") ? d.website : `https://store.steampowered.com/app/${app}`; }
    official ||= `https://store.steampowered.com/app/${app}`;
  }
  const hero = app && (await exists(`${cdn(app)}/library_hero.jpg`)) ? `${cdn(app)}/library_hero.jpg` : app ? `${cdn(app)}/header.jpg` : null;
  return { type: "game", slug, name, tagline: tagline || `Community mods for ${name}.`, genre: genre || "Game", hue: hue(slug), loaders: extra.loaders, versions: extra.versions, icon: app ? ((await exists(`${cdn(app)}/library_600x900.jpg`)) ? `${cdn(app)}/library_600x900.jpg` : `${cdn(app)}/header.jpg`) : null, banner: hero, credit: app ? "Official store artwork, property of its respective owners." : "No artwork available.", official: official || "https://thunderstore.io" };
}

// ---------- Steam Workshop ----------
const STEAM_APPS = [4000,105600,294100,108600,322330,550,211820,255710,281990,394360,236850,1158310,289070,8930,107410,221100,233860,244850,262060,646570,346110,440900,440,620,304930,270880,227300,346010,365360,239140,72850,387990,232090,24010,1217060,1142710,594570,364360,779340,1824220,203770,529340,813780,231430,1677280,500,630,362890,1840,222880,238430,224260,4920,393380,383120,324080,445220,602960,457140,219740,233450,464920,535930,718670,763890,1102190,544550,799600,558990,261550,48700,268500,392110,289130,881100,1942280,636480,1167630,585420,573090,268650,1066780,284160,228380,220200,285920,1127400,312520,418530,311690,250900,242680,312530,247080,274170,42910,238370,200710,475150,219990,492720,916440,453090,703080,493340,648350,976730,1062090,1366540,1118200,435150,270150,1621690,1250410,413150,1313860,1229490,632360,945360,552500,1203620,1145360,1097840,1172470,1085660,252490,265930,282440,40800,41070,98200,17300,2100,8190,219150,1135670,1091500,823130,1011120,1030830,1272080,1174180,531640,1266510,1086940,1144200,1599340,1263850,1328670,1203020,1291340,1659420,1672970,1569040,1850570,1229760,1426210,1149460,1290000,2050650,1943950,1623730,1868140,1888160,1948280,1360870,1454400,1970580,2073850];
async function steam(limit: number) {
  const s = sink("steam"), pf = path.join(OUT, "steam-profiles.json"), prof: Record<string, { name: string; avatar: string | null }> = (() => { try { return JSON.parse(fs.readFileSync(pf, "utf8")); } catch { return {}; } })();
  const doneApps = new Set<string>([...s.seen].filter((k) => k.startsWith("mod:steam")).map((k) => "")); // per-game resume handled by seen
  let games = 0;
  for (const app of [...new Set(STEAM_APPS)]) {
    if (games >= limit) break;
    const d = (await J(`https://store.steampowered.com/api/appdetails?appids=${app}&l=en`))?.[app]?.data;
    if (!d || d.type !== "game" || !d.name) continue;
    const name = clean(String(d.name).replace(/[™®]/g, "")), slug = ({ "garry-s-mod": "garrys-mod", "don-t-starve-together": "dont-starve-together" } as Record<string, string>)[slugify(name)] || slugify(name);
    if (s.seen.has("game:" + slug) || existingSlugs.has(slug) && ![...s.seen].some((k) => k.startsWith("mod:steam"))) { /* still allow adding mods to existing games */ }
    if (s.seen.has("game:" + slug)) { games++; continue; }
    const ids: string[] = [];
    for (let p = 1; p <= 3 && ids.length < 40; p++) {
      try { const html = await (await get(`https://steamcommunity.com/workshop/browse/?appid=${app}&browsesort=trend&section=readytouseitems&days=-1&actualsort=trend&p=${p}`, { headers: { "User-Agent": "Mozilla/5.0 modplatform-importer/1.0" } })).text(); for (const m of html.matchAll(/sharedfiles\/filedetails\/\?id=(\d+)/g)) if (!ids.includes(m[1])) ids.push(m[1]); } catch {}
      await sleep(700);
    }
    if (ids.length < 8) { console.log("skip (no workshop)", name); continue; }
    const form = new URLSearchParams({ itemcount: String(ids.length) }); ids.forEach((id, i) => form.set(`publishedfileids[${i}]`, id));
    const r = await J("https://api.steampowered.com/ISteamRemoteStorage/GetPublishedFileDetails/v1/", { method: "POST", body: form });
    const items = ((r?.response?.publishedfiledetails || []) as any[]).filter((x) => x.result === 1 && x.preview_url && x.title && !x.banned && x.visibility === 0 && !x.maybe_inappropriate_sex && Number(x.lifetime_subscriptions) > 20).sort((a, b) => b.lifetime_subscriptions - a.lifetime_subscriptions).slice(0, 14);
    if (items.length < 8) { console.log("skip (few items)", name, items.length); continue; }
    const mods: any[] = [];
    for (const x of items) {
      if (!prof[x.creator]) {
        const xml = await (await get(`https://steamcommunity.com/profiles/${x.creator}/?xml=1`).catch(() => null as any))?.text?.().catch(() => "") || "";
        prof[x.creator] = { name: clean(/<steamID><!\[CDATA\[(.*?)\]\]>/.exec(xml)?.[1] || "") || "Steam user " + String(x.creator).slice(-6), avatar: /<avatarFull><!\[CDATA\[(.*?)\]\]>/.exec(xml)?.[1] || null };
        fs.writeFileSync(pf + ".tmp", JSON.stringify(prof)); fs.renameSync(pf + ".tmp", pf); await sleep(250);
      }
      const pr = prof[x.creator], tags = (x.tags || []).map((t: any) => String(t.tag)).slice(0, 6), t = clean(x.title);
      const desc = String(x.description || "").replace(/\[\/?(h\d|b|i|u|strike|spoiler|quote|code|list|table|tr|td|th|noparse|hr|olist)\]/gi, (m: string) => (/^\[h\d\]$/i.test(m) ? "\n## " : /^\[\/h\d\]$/i.test(m) ? "\n" : /^\[\/?b\]$/i.test(m) ? "**" : "\n")).replace(/\[\*\]/g, "\n- ").replace(/\[url=([^\]]+)\]([^\[]*)\[\/url\]/gi, "[$2]($1)").replace(/\[img\][^\[]*\[\/img\]/gi, "").replace(/\[[^\]]{1,20}\]/g, "");
      const url = `https://steamcommunity.com/sharedfiles/filedetails/?id=${x.publishedfileid}`, upd = new Date(x.time_updated * 1000).toISOString();
      mods.push({ type: "mod", origin: "steam", originId: x.publishedfileid, gameSlug: slug, name: t.slice(0, 80), summary: clean(String(x.description || t).replace(/\[[^\]]*\]/g, " ").replace(/\s+/g, " ")).slice(0, 190) || t, description: toPlain(desc || t, 3000), category: categorize(t + " " + tags.join(" ") + " " + String(x.description || "").slice(0, 300)), tags,
        author: { name: pr.name, url: `https://steamcommunity.com/profiles/${x.creator}`, avatar: pr.avatar }, license: "See Workshop page", originUrl: url, sourceUrl: "", issuesUrl: "", icon: x.preview_url, gallery: [x.preview_url], downloads: Number(x.lifetime_subscriptions) || 0, followers: Number(x.favorited) || 0,
        created: new Date(x.time_created * 1000).toISOString(), updated: upd, versions: [{ version: upd.slice(0, 10), channel: "release", gameVersions: ["Latest"], loaders: ["Workshop"], changelog: "Steam Workshop items update in place. Open the Workshop page for the change notes.", externalUrl: url, fileName: `${slugify(t)}.workshop`, size: Number(x.file_size) || 0, downloads: Number(x.lifetime_subscriptions) || 0, created: upd }] });
    }
    if (!existingSlugs.has(slug)) s.write(await gameRecord(slug, name, app, { loaders: ["Workshop"], versions: ["Latest"] }));
    for (const m of mods) s.write(m);
    s.seen.add("game:" + slug); games++; console.log("steam", name, mods.length);
  }
}

// ---------- Thunderstore ----------
async function thunderstore(limit: number) {
  const s = sink("thunderstore"); let games = 0;
  const comms: any[] = []; let url: string | null = "https://thunderstore.io/api/experimental/community/";
  while (url) { const r = await J(url); if (!r) break; comms.push(...r.results); url = r.pagination?.next_link || null; }
  console.log("communities", comms.length);
  for (const c of comms) {
    if (games >= limit) break;
    const slug = slugify(c.identifier), gname = clean(c.name);
    if (s.seen.has("game:" + slug)) { games++; continue; }
    const l = await J(`https://thunderstore.io/api/cyberstorm/listing/${c.identifier}/?ordering=most-downloaded&page=1`);
    const pk = ((l?.results || []) as any[]).filter((p) => !p.is_pinned && !p.is_deprecated && !p.is_nsfw && !p.categories.some((k: any) => /modpack/i.test(k.name)) && p.download_count > 30).slice(0, 14);
    if (pk.length < 8) continue;
    const mods: any[] = [];
    for (const p of pk) {
      const d = await J(`https://thunderstore.io/api/experimental/package/${p.namespace}/${p.name}/`), v = d?.latest;
      if (!v) continue;
      const rd = await J(`https://thunderstore.io/api/experimental/package/${p.namespace}/${p.name}/${v.version_number}/readme/`);
      const page = `https://thunderstore.io/c/${c.identifier}/p/${p.namespace}/${p.name}/`, tags = p.categories.map((k: any) => k.name).slice(0, 6);
      const site = typeof v.website_url === "string" && /^https:\/\//.test(v.website_url) ? v.website_url : "";
      mods.push({ type: "mod", origin: "thunderstore", originId: `${c.identifier}/${p.namespace}-${p.name}`, gameSlug: slug, name: clean(p.name.replace(/_/g, " ")).slice(0, 80), summary: clean(p.description).slice(0, 200), description: toPlain(rd?.markdown || p.description, 3000), category: categorize(p.name + " " + p.description + " " + tags.join(" ")), tags,
        author: { name: p.namespace, url: `https://thunderstore.io/c/${c.identifier}/p/${p.namespace}/`, avatar: null }, license: "See Thunderstore page", originUrl: page, sourceUrl: /github\.com|gitlab\.com/.test(site) ? site : "", issuesUrl: "", icon: p.icon_url, gallery: [], downloads: p.download_count, followers: p.rating_count || 0, created: p.datetime_created, updated: p.last_updated,
        versions: [{ version: String(v.version_number).slice(0, 30), channel: "release", gameVersions: ["Latest"], loaders: ["Thunderstore"], changelog: "", externalUrl: v.download_url || page, fileName: `${p.namespace}-${p.name}-${v.version_number}.zip`, size: Number(p.size) || 0, downloads: p.download_count, created: v.date_created || p.last_updated }] });
    }
    if (mods.length < 8) continue;
    if (!existingSlugs.has(slug)) s.write(await gameRecord(slug, gname, await steamApp(gname), { genre: "Game", loaders: ["Thunderstore"], versions: ["Latest"], tagline: `Community mods for ${gname}, shared on Thunderstore.` }));
    for (const m of mods) s.write(m);
    s.seen.add("game:" + slug); games++; console.log("thunderstore", gname, mods.length);
  }
}

// ---------- Modrinth (Minecraft) ----------
async function modrinth(limit: number) {
  const s = sink("modrinth"), A = "https://api.modrinth.com/v2", users = new Map<string, any>();
  const LOADER: Record<string, string> = { fabric: "Fabric", forge: "Forge", neoforge: "NeoForge", quilt: "Quilt", paper: "Paper", spigot: "Spigot", bukkit: "Bukkit", velocity: "Velocity", iris: "Iris", optifine: "OptiFine", vanilla: "Vanilla" };
  let n = 0;
  for (let off = 56; n < limit; off += 100) {
    const f = encodeURIComponent(JSON.stringify([["project_type:mod"]]));
    const hits = (await J(`${A}/search?limit=100&offset=${off}&index=downloads&facets=${f}`))?.hits as any[] | undefined; if (!hits?.length) break;
    for (const h of hits) {
      if (n >= limit) break;
      if (s.seen.has("mod:modrinth" + h.project_id)) { n++; continue; }
      const p = await J(`${A}/project/${h.project_id}`), vs = ((await J(`${A}/project/${h.project_id}/version`)) || []).slice(0, 5);
      if (!p || !vs.length) continue;
      if (!users.has(h.author)) users.set(h.author, await J(`${A}/user/${h.author}`));
      const u = users.get(h.author), gal = [...(p.gallery || [])].sort((a: any, b: any) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0))[0];
      s.write({ type: "mod", origin: "modrinth", originId: p.id, gameSlug: "minecraft", name: clean(p.title).slice(0, 80), summary: clean(p.description).slice(0, 200), description: toPlain(p.body || p.description, 3000), category: p.categories?.includes("library") ? "Library" : categorize(p.title + " " + p.description), tags: [...(p.categories || []), ...(p.additional_categories || [])].slice(0, 6).map((t: string) => t[0].toUpperCase() + t.slice(1).replace(/-/g, " ")),
        author: { name: h.author, url: `https://modrinth.com/user/${h.author}`, avatar: u?.avatar_url || null }, license: p.license?.id || p.license?.name || "See source", originUrl: `https://modrinth.com/mod/${p.slug}`, sourceUrl: p.source_url || "", issuesUrl: p.issues_url || "", icon: p.icon_url || null, gallery: gal ? [gal.raw_url || gal.url] : [],
        downloads: p.downloads, followers: p.followers, created: p.published, updated: p.updated,
        versions: vs.map((v: any) => { const f = v.files.find((x: any) => x.primary) || v.files[0]; return { version: String(v.version_number).slice(0, 30), channel: v.version_type, gameVersions: (v.game_versions as string[]).filter((x) => /^\d{1,2}\.\d+(\.\d+)?$/.test(x)).slice(0, 12), loaders: (v.loaders as string[]).map((l) => LOADER[l] || l[0].toUpperCase() + l.slice(1)), changelog: toPlain(v.changelog || "", 800), externalUrl: f?.url || `https://modrinth.com/mod/${p.slug}/version/${v.id}`, fileName: f?.filename || `${p.slug}.jar`, size: f?.size || 0, downloads: v.downloads || 0, created: v.date_published }; }).filter((v: any, i: number, a: any[]) => a.findIndex((x) => x.version === v.version) === i) });
      n++; if (n % 25 === 0) console.log("modrinth", n);
    }
  }
}

const [, , which, lim] = process.argv;
({ steam, modrinth } as Record<string, (n: number) => Promise<void>>)[which]?.(Number(lim) || 1000).then(() => console.log("done", which)) ?? console.error("usage: npm run bulk <steam|thunderstore|modrinth> [limit]");
