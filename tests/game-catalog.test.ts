import test from "node:test";
import assert from "node:assert/strict";
import { nameKey, slugOf, searchCatalog, lookupGame } from "../src/lib/game-catalog";

const fake = (async (url: string) => {
  const u = String(url);
  const body = u.includes("storesearch") ? { items: [{ type: "app", id: 1, name: "R.E.P.O." }, { type: "bundle", id: 2, name: "Bundle" }] }
    : u.includes("wbsearchentities") ? { search: [{ id: "Q1", label: "REPO", description: "2025 video game" }, { id: "Q2", label: "Minecraft", description: "2011 video game" }, { id: "Q3", label: "Minecraft", description: "video game series" }] }
    : u.includes("appdetails") ? { 1: { data: { type: "dlc", name: "Extra" } } } : {};
  return new Response(JSON.stringify(body));
}) as unknown as typeof fetch;

test("names that differ only in punctuation are one game", () => {
  assert.equal(nameKey("R.E.P.O."), nameKey("repo"));
  assert.equal(slugOf("Pokémon: Red & Blue!"), "pokemon-red-blue");
});
test("search merges both sources without duplicates, bundles or series", async () => {
  assert.deepEqual((await searchCatalog("x", fake)).map((x) => `${x.source}:${x.name}`), ["steam:R.E.P.O.", "wikidata:Minecraft"]);
});
test("only real games can be added", async () => {
  assert.equal(await lookupGame("steam", "1", fake), null);
  assert.equal(await lookupGame("steam", "1; DROP", fake), null);
});
