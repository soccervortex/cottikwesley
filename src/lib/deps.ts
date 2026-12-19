import { db } from "./db";
import { resolve, type Candidate, type DepEdge, type Plan, type Kind } from "./deps-core";

type VRow = { id: number; mod_id: number; slug: string; name: string; version: string; channel: string; loaders: string; game_versions: string; file_path: string | null; file_name: string; size: number; sha256: string; external_url: string | null };
/** Published, scanned versions of a mod, newest first (releases before betas). */
export async function candidatesOf(slug: string): Promise<{ rows: VRow[]; cands: Candidate[] }> {
  const rows = (await db().prepare(`SELECT v.id,v.mod_id,m.slug,m.name,v.version,v.channel,v.loaders,v.game_versions,v.file_path,v.file_name,v.size,v.sha256,v.external_url FROM versions v JOIN mods m ON m.id=v.mod_id
    WHERE m.slug=? AND m.status='approved' AND v.scan_status='clean' ORDER BY (v.channel='release') DESC, v.id DESC`).all(slug)) as VRow[];
  const edges = rows.length ? (await db().prepare(`SELECT d.version_id,m.slug,d.kind,d.range FROM version_deps d JOIN mods m ON m.id=d.dep_mod_id WHERE d.version_id = ANY(?)`).all(rows.map((r) => r.id))) as { version_id: number; slug: string; kind: Kind; range: string }[] : [];
  const legacy = rows.length ? (await db().prepare("SELECT m.slug,d.kind FROM mod_deps d JOIN mods m ON m.id=d.dep_id WHERE d.mod_id=?").all(rows[0].mod_id)) as { slug: string; kind: Kind }[] : [];
  const cands = rows.map((r): Candidate => {
    const own = edges.filter((e) => e.version_id === r.id), deps: DepEdge[] = own.length ? own.map((e) => ({ slug: e.slug, kind: e.kind, range: e.range })) : legacy.map((e) => ({ slug: e.slug, kind: e.kind, range: "*" }));
    return { slug: r.slug, version: r.version, loaders: JSON.parse(r.loaders), gameVersions: JSON.parse(r.game_versions), deps };
  });
  return { rows, cands };
}
export type InstallItem = { slug: string; name: string; version: string; fileName: string; size: number; sha256: string; filePath: string | null; externalUrl: string | null; via: string; downloadUrl: string };
export async function resolveInstall(slug: string, o: { version?: string; loader?: string; gameVersion?: string; installed?: { slug: string; version: string }[] }): Promise<{ root: InstallItem | null; plan: Plan; items: InstallItem[] }> {
  const cache = new Map<string, Awaited<ReturnType<typeof candidatesOf>>>(), load = async (s: string) => { if (!cache.has(s)) cache.set(s, await candidatesOf(s)); return cache.get(s)!; };
  const root = await load(slug), pick = o.version ? root.cands.find((c) => c.version === o.version) : root.cands.find((c) => (!o.loader || !c.loaders.length || c.loaders.some((l) => l.toLowerCase() === o.loader!.toLowerCase())) && (!o.gameVersion || !c.gameVersions.length || c.gameVersions.includes(o.gameVersion))) ?? root.cands[0];
  if (!pick) return { root: null, plan: { install: [], optional: [], conflicts: [{ slug, reason: "No downloadable version." }] }, items: [] };
  // preload the dependency graph (breadth first) so the pure resolver stays synchronous
  const todo = [pick]; for (let i = 0; i < todo.length && i < 80; i++) for (const e of todo[i].deps) if (e.kind !== "incompatible" && !cache.has(e.slug)) { const l = await load(e.slug); todo.push(...l.cands.slice(0, 1)); for (const c of l.cands) if (!todo.includes(c)) todo.push(c); }
  const plan = resolve(pick, (s) => cache.get(s)?.cands ?? [], o);
  const toItem = (s: string, v: string, via: string): InstallItem => { const r = cache.get(s)!.rows.find((x) => x.version === v)!; return { slug: s, name: r.name, version: v, fileName: r.file_name, size: Number(r.size), sha256: r.sha256, filePath: r.file_path, externalUrl: r.external_url, via, downloadUrl: `/api/v1/download?slug=${encodeURIComponent(s)}&version=${encodeURIComponent(v)}` }; };
  return { root: toItem(slug, pick.version, ""), plan, items: plan.install.map((i) => toItem(i.slug, i.version, i.via)) };
}
/** Stores the dependencies a creator declared for a version. Unknown or other-game mods are rejected. */
export async function saveVersionDeps(versionId: number, modId: number, game: string, deps: { slug: string; kind?: string; range?: string }[]): Promise<string | null> {
  if (deps.length > 30) return "At most 30 dependencies";
  for (const dep of deps) {
    const m = (await db().prepare("SELECT id,game_slug FROM mods WHERE slug=? AND status='approved'").get(dep.slug)) as { id: number; game_slug: string } | undefined;
    if (!m) return `Dependency "${dep.slug}" does not exist or is not published`;
    if (m.id === modId) return "A mod cannot depend on itself";
    if (m.game_slug !== game) return `Dependency "${dep.slug}" is for another game`;
    const kind = ["required", "optional", "incompatible"].includes(dep.kind || "") ? dep.kind! : "required", range = (dep.range || "*").slice(0, 60);
    if (!/^[\w\s.,<>=^~*+-]*$/.test(range)) return `Invalid version range for "${dep.slug}"`;
    await db().prepare("INSERT INTO version_deps(version_id,dep_mod_id,kind,range) VALUES(?,?,?,?) ON CONFLICT(version_id,dep_mod_id,kind) DO UPDATE SET range=excluded.range").run(versionId, m.id, kind, range || "*");
  }
  return null;
}
