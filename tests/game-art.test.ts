import test from "node:test";
import assert from "node:assert/strict";
import { steamArt, wikiArt, refreshGameArt } from "../src/lib/game-art";

const steam = (hero: boolean) => (async (url: string) => String(url).includes("appdetails")
  ? new Response(JSON.stringify({ 1: { data: { header_image: "https://shared.akamai.steamstatic.com/h.jpg" } } }))
  : new Response(null, { status: hero ? 200 : 404 })) as unknown as typeof fetch;

test("uses the wide hero image when Steam has one, else the header", async () => {
  assert.match((await steamArt(1, steam(true)))!.banner, /library_hero/);
  assert.equal((await steamArt(1, steam(false)))!.banner, "https://shared.akamai.steamstatic.com/h.jpg");
});
test("a Steam failure changes nothing and does not throw", async () => {
  let writes = 0;
  const db = { prepare: () => ({ run: async () => { writes++; } }) } as never;
  await refreshGameArt(db, [{ slug: "a", steam: 1 }, { slug: "b" }], (async () => { throw new Error("offline"); }) as typeof fetch);
  assert.equal(writes, 0);
});
test("a game outside Steam falls back to its Commons logo, marked so it is not cropped", async () => {
  const f = (async (url: string) => new Response(JSON.stringify(String(url).includes("wikidata.org")
    ? { entities: { Q1: { claims: { P154: [{ mainsnak: { datavalue: { value: "Logo.png" } } }] } } } }
    : { query: { pages: { 1: { imageinfo: [{ thumburl: "https://upload.wikimedia.org/l.png?utm=1" }] } } } }))) as unknown as typeof fetch;
  assert.equal((await wikiArt("Q1", f))!.banner, "https://upload.wikimedia.org/l.png?logo");
});
