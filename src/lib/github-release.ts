/** Import a mod file from a GitHub release. Only the fixed api.github.com host is contacted.
 *  Ownership proof: the repository holds a `.modplatform` file with a line containing the user's code.
 *  Only people with write access can add that file. Forks are refused, otherwise anyone could fork and "own" someone else's mod. */
import { normalizeGithubUrl } from "./github";

type U = { id: number; username: string };
export const PROOF_FILE = ".modplatform";
export const ownershipCode = (u: U) => `modplatform-verify-${u.username.toLowerCase()}-${u.id}`;

export type Release = { tag: string; version: string; name: string; notes: string; prerelease: boolean; assets: { id: number; name: string; size: number }[] };
export type RepoInfo = { url: string; name: string; description: string; license: string; fork: boolean; verified: boolean; code: string; releases: Release[] };

const headers = (accept: string) => ({ "User-Agent": "ModPlatform", Accept: accept, ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}) });
async function get(f: typeof fetch, url: string, accept = "application/vnd.github+json", ms = 15_000) {
  const r = await f(url, { headers: headers(accept), signal: AbortSignal.timeout(ms), cache: "no-store" });
  if (r.status === 403 || r.status === 429) throw new Error("GitHub is rate limiting us right now. Try again later.");
  return r;
}
function apiBase(input: string) {
  const url = normalizeGithubUrl(input);
  if (!url) throw new Error("Enter a GitHub repository, for example https://github.com/owner/repo");
  return { url, api: "https://api.github.com/repos/" + url.slice("https://github.com/".length) };
}
async function repoAndProof(input: string, user: U, f: typeof fetch) {
  const { url, api } = apiBase(input);
  const r = await get(f, api);
  if (!r.ok) throw new Error("Repository not found. It has to be public.");
  const repo = (await r.json()) as { name: string; description: string | null; fork: boolean; license: { spdx_id: string } | null };
  const p = await get(f, `${api}/contents/${PROOF_FILE}`, "application/vnd.github.raw");
  const verified = !repo.fork && p.ok && (await p.text()).slice(0, 4000).split(/\r?\n/).some((l) => l.trim().toLowerCase() === ownershipCode(user));
  return { url, api, repo, verified };
}

export async function inspectRepo(input: string, user: U, f: typeof fetch = fetch): Promise<RepoInfo> {
  const { url, api, repo, verified } = await repoAndProof(input, user, f);
  const r = await get(f, `${api}/releases?per_page=15`);
  const list = (r.ok ? await r.json() : []) as { tag_name: string; name: string | null; body: string | null; prerelease: boolean; draft: boolean; assets: { id: number; name: string; size: number }[] }[];
  return {
    url, name: repo.name, description: repo.description ?? "", license: repo.license?.spdx_id ?? "", fork: repo.fork, verified, code: ownershipCode(user),
    releases: list.filter((x) => !x.draft).map((x) => ({ tag: x.tag_name, version: x.tag_name.replace(/^v(?=\d)/i, "").slice(0, 32), name: x.name || x.tag_name, notes: (x.body ?? "").slice(0, 5000), prerelease: x.prerelease, assets: x.assets.map((a) => ({ id: a.id, name: a.name, size: a.size })) })),
  };
}

export async function downloadAsset(input: string, assetId: number, user: U, max: number, f: typeof fetch = fetch): Promise<{ fileName: string; buf: Buffer }> {
  if (!Number.isInteger(assetId) || assetId <= 0) throw new Error("Pick a release file.");
  const { api, repo, verified } = await repoAndProof(input, user, f);
  if (!verified) throw new Error(repo.fork ? "Forks cannot be imported." : `Add the file ${PROOF_FILE} with your code to the repository first.`);
  const url = `${api}/releases/assets/${assetId}`; // scoped to this repository, so it cannot point at another one
  const meta = await get(f, url);
  if (!meta.ok) throw new Error("That release file no longer exists.");
  const { name, size } = (await meta.json()) as { name: string; size: number };
  if (size > max) throw new Error("That file is too large.");
  const r = await get(f, url, "application/octet-stream", 120_000);
  if (!r.ok || !r.body) throw new Error("Could not download the file from GitHub.");
  const parts: Uint8Array[] = [];
  let total = 0;
  for await (const chunk of r.body as unknown as AsyncIterable<Uint8Array>) {
    if ((total += chunk.length) > max) throw new Error("That file is too large.");
    parts.push(chunk);
  }
  return { fileName: name, buf: Buffer.concat(parts) };
}
