/** Self checks: `npm run check`. Uses a throwaway DATA_DIR. */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "mp-check-"));
// Always use a throwaway embedded database, never the real DATABASE_URL.
delete process.env.DATABASE_URL;
(async () => {
  const cat = JSON.parse(fs.readFileSync("data/catalog.json", "utf8"));
  const seen = new Set<string>(cat.mods.map((m: any) => m.origin + "\0" + m.originId));
  if (fs.existsSync("data/catalog")) for (const f of fs.readdirSync("data/catalog")) for (const m of JSON.parse(fs.readFileSync("data/catalog/" + f, "utf8")).mods || []) if (!seen.has(m.origin + "\0" + m.originId)) { seen.add(m.origin + "\0" + m.originId); cat.mods.push(m); }
  // 1. Every imported mod shows source, author and license.
  const miss = cat.mods.filter((m: any) => !/^https:\/\//.test(m.originUrl) || !m.author?.name || !m.license || !m.origin);
  assert.equal(miss.length, 0, `imported mods without source/author/license: ${miss.map((m: any) => m.name).join(", ")}`);
  console.log(`ok sources: ${cat.mods.length} mods all have origin link, author and license`);
  // 2. Catalog reload keeps user data.
  const { db, catalogReady } = await import("../src/lib/db");
  const { loadCatalog } = await import("../src/lib/catalog");
  const d = db();
  await catalogReady();
  const game = (await d.prepare("SELECT slug FROM games LIMIT 1").get() as any).slug;
  const uid = Number((await d.prepare("INSERT INTO users(username,email,password_hash) VALUES('keep','keep@example.com','x')").run()).lastInsertRowid);
  const mid = Number((await d.prepare("INSERT INTO mods(slug,name,category,game_slug,author_id,status) VALUES('keep-mod','Keep mod','Utility',?,?,'approved')").run(game, uid)).lastInsertRowid);
  await d.prepare("INSERT INTO comments(mod_id,user_id,body) VALUES(?,?,'hello')").run(mid, uid);
  await d.prepare("INSERT INTO uploads(id,user_id,file_name,size,sha256,path) VALUES('u1',?,'a.zip',1,'x','/x')").run(uid);
  await loadCatalog(d, true); await loadCatalog(d, true);
  const n = async (sql: string) => ((await d.prepare(sql).get()) as any).c;
  assert.equal(await n("SELECT COUNT(*) c FROM users WHERE username='keep'"), 1);
  assert.equal(await n("SELECT COUNT(*) c FROM mods WHERE slug='keep-mod'"), 1);
  assert.equal(await n("SELECT COUNT(*) c FROM comments WHERE body='hello'"), 1);
  assert.equal(await n("SELECT COUNT(*) c FROM uploads WHERE id='u1'"), 1);
  assert.equal(await n("SELECT COUNT(*) c FROM mods WHERE origin IS NOT NULL"), cat.mods.length);
  console.log("ok catalog reload keeps accounts, mods, comments and uploads");
  // 3. File checks.
  const { checkFile, cleanFileName } = await import("../src/lib/filecheck");
  const zip = (name: string) => { // minimal zip with one entry
    const n = Buffer.from(name), lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(n.length, 28);
    const cd = Buffer.concat([ch, n]), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(1, 8); e.writeUInt16LE(1, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(30 + n.length, 16);
    return Buffer.concat([lh, n, cd, e]);
  };
  assert.equal(checkFile("a.zip", zip("mod/readme.txt")), null);
  assert.match(checkFile("a.zip", zip("../../evil.dll"))!, /unsafe path/);
  assert.match(checkFile("a.exe", Buffer.from("MZ....."))!, /not allowed/);
  assert.match(checkFile("a.zip", Buffer.from("not a zip at all"))!, /not a valid ZIP/);
  assert.equal(cleanFileName("../../etc/passwd"), "passwd");
  assert.equal(cleanFileName("..\\..\\x.zip"), "x.zip");
  console.log("ok file checks (type, zip magic, zip slip, file names)");
  // 4. Tokens expire and are single use.
  const { createToken, consumeToken } = await import("../src/lib/auth");
  const t = await createToken(uid, "reset");
  assert.equal(await consumeToken(t, "verify"), null);
  assert.equal(await consumeToken(t, "reset"), uid);
  assert.equal(await consumeToken(t, "reset"), null);
  const t2 = await createToken(uid, "reset"); await d.prepare("UPDATE auth_tokens SET expires_at=1").run();
  assert.equal(await consumeToken(t2, "reset"), null);
  console.log("ok tokens are single use and expire");
  fs.rmSync(process.env.DATA_DIR!, { recursive: true, force: true });
})().catch((e) => { console.error("FAIL", e.message); process.exit(1); });
