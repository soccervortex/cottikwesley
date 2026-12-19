/** Pure dependency logic (no database): version ranges and conflict aware resolution. */
export type Kind = "required" | "optional" | "incompatible";
export type DepEdge = { slug: string; kind: Kind; range: string };
export type Candidate = { slug: string; version: string; loaders: string[]; gameVersions: string[]; deps: DepEdge[] };
export type Conflict = { slug: string; reason: string };
export type Plan = { install: { slug: string; version: string; via: string }[]; optional: { slug: string; range: string }[]; conflicts: Conflict[] };

const parts = (v: string) => v.replace(/^v/i, "").split(/[.+-]/).map((x) => (/^\d+$/.test(x) ? Number(x) : 0));
export function cmpVersion(a: string, b: string) { const x = parts(a), y = parts(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] ?? 0) - (y[i] ?? 0); if (d) return d < 0 ? -1 : 1; } return 0; }
/** Supports "*", exact "1.2.0", "1.x", comparators ">=1.2.0 <2.0.0" (space or comma separated), caret "^1.2.0" and tilde "~1.2.0". */
export function satisfies(version: string, range: string): boolean {
  const r = (range || "*").trim(); if (!r || r === "*") return true;
  return r.split(/[\s,]+/).filter(Boolean).every((tok) => {
    let m = /^(>=|<=|>|<|=)?\s*v?(\d[\w.+-]*)$/.exec(tok);
    if (m && !/x$/i.test(m[2])) { const c = cmpVersion(version, m[2]), op = m[1] || "="; return op === ">=" ? c >= 0 : op === "<=" ? c <= 0 : op === ">" ? c > 0 : op === "<" ? c < 0 : c === 0; }
    m = /^([\^~])v?(\d+(?:\.\d+)*)$/.exec(tok);
    if (m) { const p = parts(m[2]); const hi = m[1] === "^" ? (p[0] > 0 ? [p[0] + 1] : p[1] > 0 ? [0, p[1] + 1] : [0, 0, (p[2] ?? 0) + 1]) : [p[0], (p[1] ?? 0) + 1]; return cmpVersion(version, m[2]) >= 0 && cmpVersion(version, hi.join(".")) < 0; }
    m = /^v?(\d+(?:\.\d+)*)\.[xX*]$/.exec(tok);
    if (m) { const p = parts(m[1]), v = parts(version); return p.every((n, i) => v[i] === n); }
    return false;
  });
}
const compat = (c: Candidate, loader?: string, gv?: string) => (!loader || !c.loaders.length || c.loaders.some((l) => l.toLowerCase() === loader.toLowerCase())) && (!gv || !c.gameVersions.length || c.gameVersions.includes(gv));

/** Picks, for every required dependency (transitively), the newest compatible version that satisfies all collected ranges.
 *  `versions(slug)` returns candidates newest first. `installed` mods count as already present (and take part in conflict checks). */
export function resolve(root: Candidate, versions: (slug: string) => Candidate[], opts: { loader?: string; gameVersion?: string; installed?: { slug: string; version: string }[] } = {}): Plan {
  const plan: Plan = { install: [], optional: [], conflicts: [] }, chosen = new Map<string, Candidate>([[root.slug, root]]), via = new Map<string, string>([[root.slug, ""]]);
  const have = new Map((opts.installed || []).map((i) => [i.slug, i.version])), ranges = new Map<string, { from: string; range: string }[]>(), opt = new Map<string, string>(), incompat: { from: string; slug: string }[] = [];
  const queue: Candidate[] = [root], seen = new Set<string>([root.slug + "@" + root.version]);
  for (let guard = 0; queue.length && guard < 500; guard++) {
    const cur = queue.shift()!;
    for (const e of cur.deps) {
      if (e.kind === "incompatible") { incompat.push({ from: cur.slug, slug: e.slug }); continue; }
      if (e.kind === "optional") { if (!opt.has(e.slug)) opt.set(e.slug, e.range); continue; }
      const list = ranges.get(e.slug) ?? []; list.push({ from: cur.slug, range: e.range }); ranges.set(e.slug, list);
      const installedV = have.get(e.slug);
      if (installedV !== undefined && list.every((x) => satisfies(installedV, x.range))) continue;
      const pick = versions(e.slug).find((c) => compat(c, opts.loader, opts.gameVersion) && list.every((x) => satisfies(c.version, x.range)));
      if (!pick) { if (!plan.conflicts.some((c) => c.slug === e.slug)) plan.conflicts.push({ slug: e.slug, reason: versions(e.slug).length ? `No compatible version of ${e.slug} satisfies ${list.map((x) => `${x.range} (from ${x.from})`).join(" and ")}.` : `${e.slug} is not available.` }); continue; }
      const prev = chosen.get(e.slug);
      if (prev && prev.version === pick.version) continue;
      chosen.set(e.slug, pick); via.set(e.slug, cur.slug);
      if (!seen.has(pick.slug + "@" + pick.version)) { seen.add(pick.slug + "@" + pick.version); queue.push(pick); }
    }
  }
  for (const { from, slug } of incompat) if (chosen.has(slug) || have.has(slug)) plan.conflicts.push({ slug, reason: `${from} is incompatible with ${slug}.` });
  for (const [slug, c] of chosen) { const iv = have.get(slug); if (slug !== root.slug && !(iv !== undefined && iv === c.version)) plan.install.push({ slug, version: c.version, via: via.get(slug) || "" }); }
  for (const [slug, v] of have) for (const c of chosen.values()) for (const e of c.deps) if (e.kind === "incompatible" && e.slug === slug && satisfies(v, e.range) && !plan.conflicts.some((x) => x.slug === slug)) plan.conflicts.push({ slug, reason: `${c.slug} is incompatible with installed ${slug} ${v}.` });
  plan.install.sort((a, b) => (a.via === b.via ? 0 : a.via === root.slug ? 1 : -1));
  for (const [slug, range] of opt) if (!chosen.has(slug) && !have.has(slug)) plan.optional.push({ slug, range });
  return plan;
}
