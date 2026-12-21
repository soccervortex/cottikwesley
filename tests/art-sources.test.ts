import test from "node:test";
import assert from "node:assert/strict";
import { findArt, isChoiceUrl } from "../src/lib/art-sources";

test("only the sources' own image hosts may be downloaded", () => {
  assert.ok(isChoiceUrl("https://cdn2.steamgriddb.com/hero/a.png"));
  for (const bad of ["http://media.rawg.io/a.jpg", "https://media.rawg.io.evil.test/a.jpg", "https://127.0.0.1/a.png", "nonsense"]) assert.ok(!isChoiceUrl(bad), bad);
});
test("sources with a key join in, and a failing one hides nothing", async () => {
  process.env.RAWG_API_KEY = "test"; process.env.STEAMGRIDDB_API_KEY = "test";
  const f = (async (url: string) => {
    if (String(url).includes("steamgriddb")) throw new Error("down");
    return new Response(JSON.stringify({ results: [{ background_image: "https://media.rawg.io/a.jpg" }, { background_image: null }] }));
  }) as unknown as typeof fetch;
  assert.deepEqual(await findArt({ name: "x" }, f), [{ source: "RAWG", url: "https://media.rawg.io/a.jpg" }]);
  delete process.env.RAWG_API_KEY; delete process.env.STEAMGRIDDB_API_KEY;
});
