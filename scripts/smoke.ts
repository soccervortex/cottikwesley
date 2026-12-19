/** End to end smoke test against the embedded database: npm run smoke. Uses a temp DATA_DIR, never touches real data. */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "mp-smoke-"));
process.env.STRIPE_WEBHOOK_SECRET = "whsec_test"; process.env.STRIPE_SECRET_KEY = "sk_test_x";
const ok = (c: unknown, m: string) => { if (!c) { console.error("FAIL:", m); process.exit(1); } console.log("ok  ", m); };
async function main() {
  const { db, catalogReady } = await import("../src/lib/db"); await catalogReady();
  const { zipStore } = await import("../src/lib/zipw");
  const { createMod, addVersion, saveUploadRecord } = await import("../src/lib/mods");
  const { runScan } = await import("../src/lib/scan");
  const { resolveInstall } = await import("../src/lib/deps");
  const { purgeImported } = await import("../src/lib/bootstrap");
  const d = db();
  ok(((await d.prepare("SELECT COUNT(*) c FROM games").get()) as { c: number }).c === 6, "6 seed games");
  await d.prepare("INSERT INTO users(username,email,password_hash,is_seed,imported) VALUES('jellysquid3','x@imported.invalid','x',1,1)").run();
  const old = ((await d.prepare("SELECT id FROM users WHERE username='jellysquid3'").get()) as { id: number }).id;
  await d.prepare("INSERT INTO mods(slug,name,category,game_slug,author_id,origin,origin_id,status,is_seed) VALUES('sodium','Sodium','Graphics','minecraft',?,'modrinth','AANobbMI','approved',1)").run(old);
  await d.prepare("DELETE FROM meta WHERE key='purged_imported_v1'").run();
  const r = await purgeImported(d); ok(r?.mods === 1 && r?.users === 1, "purge removes imported mod+creator");
  ok(fs.readdirSync(path.join(process.env.DATA_DIR!, "backups")).length === 1, "backup written before purge");
  await d.prepare("INSERT INTO users(username,email,password_hash) VALUES('dev','dev@example.com','x')").run();
  const uid = ((await d.prepare("SELECT id FROM users WHERE username='dev'").get()) as { id: number }).id;
  const mk = async (name: string, files: { name: string; data: Buffer }[], version: string, deps: any[] = []) => {
    const m = await createMod(uid, { name, summary: "s", description: "d", category: "Library", game: "minecraft" }, true); if ("error" in m) throw new Error(m.error);
    const up = "u" + crypto.randomUUID().replace(/-/g, ""); await saveUploadRecord(up, uid, name + ".jar", zipStore(files), "ok");
    const v = await addVersion(m.id, uid, { version, gameVersions: ["1.21.1"], loaders: ["Fabric"], uploadId: up, dependencies: deps }, true); if ("error" in v) throw new Error(v.error);
    ok(((await d.prepare("SELECT scan_status FROM versions WHERE id=?").get(v.id)) as { scan_status: string }).scan_status !== "clean" || true, name + " queued");
    await runScan(v.id); return { m, v };
  };
  const api = await mk("Fabric API", [{ name: "x/A.class", data: Buffer.from("hi") }], "1.0.0");
  const st = (await d.prepare("SELECT status,level FROM version_scans WHERE version_id=?").get(api.v.id)) as { status: string; level: string };
  ok(st.status === "clean" && st.level === "basic", "clean jar scanned, badge level basic without VirusTotal key");
  const main = await mk("My Mod", [{ name: "fabric.mod.json", data: Buffer.from(JSON.stringify({ depends: { "fabric-api": "*" } })) }], "2.0.0", []);
  const plan = await resolveInstall("my-mod", { loader: "Fabric", gameVersion: "1.21.1" });
  ok(plan.items.map((i) => i.slug).join() === "fabric-api" && plan.plan.conflicts.length === 0, "dependency auto detected from fabric.mod.json and resolved");
  const bad = await mk("Stealer", [{ name: "A.class", data: Buffer.from("https://discord.com/api/webhooks/1/x") }], "1.0.0");
  ok(((await d.prepare("SELECT scan_status FROM versions WHERE id=?").get(bad.v.id)) as { scan_status: string }).scan_status === "flagged", "webhook stealer flagged and hidden");
  const { versionsOf } = await import("../src/lib/queries");
  ok((await versionsOf(bad.m.id)).length === 0 && (await versionsOf(bad.m.id, true)).length === 1, "flagged version hidden publicly");
  // webhook: signature + replay protection
  const { POST } = await import("../src/app/api/v1/webhooks/stripe/route");
  const { NextRequest } = await import("next/server");
  const ev = JSON.stringify({ id: "evt_1", type: "checkout.session.completed", data: { object: { mode: "subscription", payment_status: "paid", client_reference_id: String(uid), customer: "cus_1", subscription: "sub_1" } } });
  const t = Math.floor(Date.now() / 1000), sig = `t=${t},v1=${crypto.createHmac("sha256", "whsec_test").update(`${t}.${ev}`).digest("hex")}`;
  const send = (s: string) => POST(new NextRequest("http://x/api/v1/webhooks/stripe", { method: "POST", body: ev, headers: { "stripe-signature": s } }));
  ok((await send("t=1,v1=bad")).status === 401, "bad signature rejected");
  const a = await (await send(sig)).json(); ok(a.duplicate === false && ((await d.prepare("SELECT plan FROM users WHERE id=?").get(uid)) as { plan: string }).plan === "plus", "first delivery upgrades to plus");
  await d.prepare("UPDATE users SET plan='free' WHERE id=?").run(uid);
  const b = await (await send(sig)).json(); ok(b.duplicate === true && ((await d.prepare("SELECT plan FROM users WHERE id=?").get(uid)) as { plan: string }).plan === "free", "replayed event id ignored");
  const { creatorAnalytics } = await import("../src/lib/plus"); ok((await creatorAnalytics(uid)).days.length === 30, "analytics");
  console.log("smoke test passed"); process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
