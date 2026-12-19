import test from "node:test";
import assert from "node:assert/strict";
import { analyzeStatic, peImports } from "../src/lib/scan-static";
import { zipStore } from "../src/lib/zipw";

/** Builds a tiny x64 PE whose import table lists the given functions of kernel32.dll. */
function pe(funcs: string[], managed = false): Buffer {
  const b = Buffer.alloc(0x1000); b.write("MZ", 0); b.writeUInt32LE(0x80, 0x3c); b.write("PE\0\0", 0x80, "latin1");
  b.writeUInt16LE(0x8664, 0x84); b.writeUInt16LE(1, 0x86); b.writeUInt16LE(0xf0, 0x94); const opt = 0x98; b.writeUInt16LE(0x20b, opt);
  const dd = opt + 112; b.writeUInt32LE(0x1000, dd + 8); if (managed) b.writeUInt32LE(0x1000, dd + 14 * 8);
  const sec = opt + 0xf0; b.write(".idata", sec); b.writeUInt32LE(0x800, sec + 8); b.writeUInt32LE(0x1000, sec + 12); b.writeUInt32LE(0x800, sec + 16); b.writeUInt32LE(0x400, sec + 20);
  const base = 0x400, rva = (o: number) => o - base + 0x1000; let name = base + 0x200, thunk = base + 0x100;
  b.writeUInt32LE(rva(thunk), base); b.writeUInt32LE(rva(base + 0x180), base + 12); b.writeUInt32LE(rva(thunk), base + 16); b.write("kernel32.dll\0", base + 0x180);
  for (const f of funcs) { b.writeBigUInt64LE(BigInt(rva(name)), thunk); thunk += 8; b.write(f + "\0", name + 2); name += 2 + f.length + 2; }
  return b.subarray(0, 0x400 + 0x400);
}
test("PE import parser reads library and function names", () => {
  const r = peImports(pe(["CreateFileW", "WriteProcessMemory"]))!;
  assert.deepEqual(r.libs, ["kernel32.dll"]); assert.deepEqual(r.funcs, ["CreateFileW", "WriteProcessMemory"]); assert.equal(r.x64, true);
});
test("process injection imports are flagged", () => {
  const r = analyzeStatic("Evil.dll", pe(["CreateRemoteThread", "WriteProcessMemory", "VirtualAllocEx"]));
  assert.equal(r.verdict, "flagged"); assert.ok(r.findings.some((f) => f.code === "process-injection"));
});
test("a benign dll passes", () => { const r = analyzeStatic("Plugin.dll", pe(["CreateFileW", "ReadFile"], true)); assert.equal(r.verdict, "clean"); assert.equal(r.fileType, "pe"); });
test("exe disguised as jar is flagged", () => { assert.equal(analyzeStatic("mod.jar", pe(["ReadFile"])).verdict, "flagged"); });
test("zip with path traversal and webhook class is flagged", () => {
  const z = Buffer.from(zipStore([{ name: "xx/evil.txt", data: Buffer.from("x") }]).toString("latin1").replaceAll("xx/evil", "../evil"), "latin1");
  assert.ok(analyzeStatic("a.zip", z).findings.some((f) => f.code === "path-traversal"));
  const j = zipStore([{ name: "A.class", data: Buffer.from("https://discord.com/api/webhooks/123/abc") }]);
  assert.equal(analyzeStatic("a.jar", j).verdict, "flagged");
});
test("zip bomb entry counts are flagged and a normal jar passes with dependency hints", () => {
  const many = zipStore(Array.from({ length: 20001 }, (_, i) => ({ name: `f${i}.txt`, data: Buffer.alloc(0) })));
  assert.ok(analyzeStatic("a.zip", many).findings.some((f) => f.code === "zip-bomb"));
  const ok = zipStore([{ name: "fabric.mod.json", data: Buffer.from(JSON.stringify({ id: "x", depends: { minecraft: "*", "fabric-api": "*" } })) }, { name: "x/Main.class", data: Buffer.from("hello") }]);
  const r = analyzeStatic("x.jar", ok); assert.equal(r.verdict, "clean"); assert.deepEqual(r.depHints, ["fabric-api"]);
});
