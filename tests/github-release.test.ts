import test from "node:test";
import assert from "node:assert/strict";
import { inspectRepo, downloadAsset, ownershipCode } from "../src/lib/github-release";

const user = { id: 7, username: "Sam" };
const repoUrl = "https://github.com/sam/coolmod";
const api = "https://api.github.com/repos/sam/coolmod";
/** Fake GitHub: a map from URL to body. Anything else is a 404. */
const gh = (routes: Record<string, unknown>) => (async (url: string | URL | Request) => {
  const b = routes[String(url)];
  if (b === undefined) return new Response("{}", { status: 404 });
  return new Response(typeof b === "string" ? b : JSON.stringify(b), { status: 200 });
}) as typeof fetch;
const base = (proof?: string, extra: object = {}) => ({
  [api]: { name: "coolmod", description: "Does cool things", fork: false, license: { spdx_id: "MIT" }, ...extra },
  [`${api}/releases?per_page=15`]: [{ tag_name: "v1.2.0", name: "1.2", body: "Fixes", prerelease: false, draft: false, assets: [{ id: 5, name: "coolmod.zip", size: 4 }] }, { tag_name: "v9", draft: true, assets: [] }],
  ...(proof === undefined ? {} : { [`${api}/contents/.modplatform`]: proof }),
});

test("repo is verified only when .modplatform holds this user's exact code", async () => {
  const code = ownershipCode(user);
  assert.equal((await inspectRepo(repoUrl, user, gh(base(`# proof\n${code}\n`)))).verified, true);
  assert.equal((await inspectRepo(repoUrl, user, gh(base(code + "0")))).verified, false);
  assert.equal((await inspectRepo(repoUrl, user, gh(base(ownershipCode({ id: 70, username: "Sam" }))))).verified, false);
  assert.equal((await inspectRepo(repoUrl, user, gh(base()))).verified, false);
});
test("forks never count as verified", async () => {
  const r = await inspectRepo(repoUrl, user, gh(base(ownershipCode(user), { fork: true })));
  assert.equal(r.verified, false); assert.equal(r.fork, true);
});
test("drafts are hidden and the version has no v prefix", async () => {
  const r = await inspectRepo(repoUrl, user, gh(base()));
  assert.deepEqual(r.releases.map((x) => x.version), ["1.2.0"]);
});
test("download refuses without proof and returns the file with it", async () => {
  const asset = { [`${api}/releases/assets/5`]: "data" };
  await assert.rejects(downloadAsset(repoUrl, 5, user, 100, gh({ ...base(), ...asset })), /\.modplatform/);
  const proof = base(ownershipCode(user));
  let calls = 0;
  const f = gh(proof);
  const withMeta = (async (u: string, init?: RequestInit) => {
    if (u === `${api}/releases/assets/5`) { calls++; return (init?.headers as Record<string, string>).Accept === "application/octet-stream" ? new Response("data") : new Response(JSON.stringify({ name: "coolmod.zip", size: 4 })); }
    return f(u, init);
  }) as typeof fetch;
  const got = await downloadAsset(repoUrl, 5, user, 100, withMeta);
  assert.equal(got.fileName, "coolmod.zip"); assert.equal(got.buf.toString(), "data"); assert.equal(calls, 2);
  await assert.rejects(downloadAsset(repoUrl, 5, user, 3, withMeta), /too large/i);
});
