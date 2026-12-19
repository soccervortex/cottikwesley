import test from "node:test";
import assert from "node:assert/strict";
import { resolve, satisfies, cmpVersion, type Candidate } from "../src/lib/deps-core";
const c = (slug: string, version: string, deps: Candidate["deps"] = [], loaders = ["Fabric"], gv = ["1.21.1"]): Candidate => ({ slug, version, loaders, gameVersions: gv, deps });
test("ranges", () => {
  assert.equal(cmpVersion("1.10.0", "1.9.9"), 1);
  assert.ok(satisfies("1.4.2", ">=1.2.0 <2.0.0")); assert.ok(!satisfies("2.0.0", ">=1.2.0 <2.0.0"));
  assert.ok(satisfies("1.9.0", "^1.2.0")); assert.ok(!satisfies("2.0.0", "^1.2.0")); assert.ok(satisfies("1.2.9", "~1.2.0")); assert.ok(satisfies("1.5", "1.x")); assert.ok(satisfies("3", "*"));
});
test("resolves transitive requirements and picks newest satisfying version", () => {
  const db: Record<string, Candidate[]> = { api: [c("api", "2.0.0"), c("api", "1.5.0")], lib: [c("lib", "1.0.0", [{ slug: "api", kind: "required", range: "<2.0.0" }])] };
  const root = c("mod", "1.0.0", [{ slug: "lib", kind: "required", range: "*" }, { slug: "api", kind: "required", range: "*" }]);
  const p = resolve(root, (s) => db[s] || [], { loader: "Fabric", gameVersion: "1.21.1" });
  assert.deepEqual(p.conflicts, []); assert.deepEqual(p.install.map((i) => i.slug + "@" + i.version).sort(), ["api@1.5.0", "lib@1.0.0"]);
});
test("detects unsatisfiable ranges, incompatibility and wrong loader", () => {
  const db: Record<string, Candidate[]> = { api: [c("api", "2.0.0")], other: [c("other", "1.0.0")] };
  assert.equal(resolve(c("m", "1", [{ slug: "api", kind: "required", range: "<2.0.0" }]), (s) => db[s] || []).conflicts.length, 1);
  assert.equal(resolve(c("m", "1", [{ slug: "other", kind: "incompatible", range: "*" }]), (s) => db[s] || [], { installed: [{ slug: "other", version: "1.0.0" }] }).conflicts.length, 1);
  assert.equal(resolve(c("m", "1", [{ slug: "api", kind: "required", range: "*" }]), (s) => db[s] || [], { loader: "Forge" }).conflicts.length, 1);
});
test("installed dependencies are not reinstalled; optional ones are listed", () => {
  const db: Record<string, Candidate[]> = { api: [c("api", "2.0.0")] };
  const p = resolve(c("m", "1", [{ slug: "api", kind: "required", range: "*" }, { slug: "extra", kind: "optional", range: "*" }]), (s) => db[s] || [], { installed: [{ slug: "api", version: "2.0.0" }] });
  assert.deepEqual(p.install, []); assert.deepEqual(p.optional, [{ slug: "extra", range: "*" }]);
});
