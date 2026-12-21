import test from "node:test";
import assert from "node:assert/strict";
import { findArt, isChoiceUrl } from "../src/lib/art-sources";

test("only the sources' own image hosts may be downloaded", () => {
  assert.ok(isChoiceUrl("https://cdn2.steamgriddb.com/hero/a.png"));
  for (const bad of ["http://cdn2.steamgriddb.com/a.jpg", "https://cdn2.steamgriddb.com.evil.test/a.jpg", "https://127.0.0.1/a.png", "nonsense"]) assert.ok(!isChoiceUrl(bad), bad);
});
test("SteamGridDB joins in with a key, and a failing source hides nothing", async () => {
  process.env.STEAMGRIDDB_API_KEY = "test";
  const f = (async (url: string) => {
    const u = String(url);
    if (u.includes("wikidata")) throw new Error("down");
    return new Response(JSON.stringify(u.includes("autocomplete") ? { data: [{ id: 1 }] } : u.includes("heroes") ? { data: [{ url: "https://cdn2.steamgriddb.com/a.png" }] } : { data: [] }));
  }) as unknown as typeof fetch;
  assert.deepEqual(await findArt({ name: "x", wikidata: "Q1" }, f), [{ source: "SteamGridDB", url: "https://cdn2.steamgriddb.com/a.png" }]);
  delete process.env.STEAMGRIDDB_API_KEY;
});
