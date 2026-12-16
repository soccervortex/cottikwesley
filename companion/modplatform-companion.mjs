#!/usr/bin/env node
// ModPlatform companion: installs mods from your queue. Node 18+, no dependencies.
// Usage: node modplatform-companion.mjs [setup | once | run]   (default: run)
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import readline from "node:readline/promises";

const CONFIG = process.env.MODPLATFORM_CONFIG || path.join(os.homedir(), ".modplatform-companion.json");
const home = os.homedir();
const mcDefault = process.platform === "win32" ? path.join(process.env.APPDATA || home, ".minecraft", "mods") : process.platform === "darwin" ? path.join(home, "Library", "Application Support", "minecraft", "mods") : path.join(home, ".minecraft", "mods");
const defaults = { server: "https://modplatform.stratahost.xyz", token: "", intervalMinutes: 5, games: { minecraft: mcDefault } };
const load = () => { try { return { ...defaults, ...JSON.parse(fs.readFileSync(CONFIG, "utf8")) }; } catch { return { ...defaults }; } };
const log = (...a) => console.log(new Date().toISOString().slice(0, 19).replace("T", " "), ...a);

async function setup() {
  const c = load(), rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  c.server = (await rl.question(`Server [${c.server}]: `)).trim() || c.server;
  c.token = (await rl.question("Device token from the Library page: ")).trim() || c.token;
  for (const [g, d] of Object.entries(c.games)) c.games[g] = (await rl.question(`Mods folder for ${g} [${d}]: `)).trim() || d;
  for (;;) { const g = (await rl.question("Add another game slug (empty to finish): ")).trim(); if (!g) break; c.games[g] = (await rl.question(`Folder for ${g}: `)).trim(); }
  rl.close(); fs.writeFileSync(CONFIG, JSON.stringify(c, null, 2), { mode: 0o600 }); log("Saved", CONFIG);
}

async function api(c, p, init = {}) {
  const r = await fetch(c.server.replace(/\/$/, "") + p, { ...init, headers: { Authorization: `Bearer ${c.token}`, "Content-Type": "application/json", ...init.headers } });
  return r;
}
const ack = (c, id, status, error = "") => api(c, `/api/v1/sync/queue/${id}`, { method: "POST", body: JSON.stringify({ status, error }) }).catch(() => {});

async function install(c, it) {
  const dir = c.games[it.mod.game_slug];
  if (!dir) throw new Error(`No folder configured for game "${it.mod.game_slug}". Run setup.`);
  if (!it.version || !it.download_url || !it.version.direct_file) throw new Error("This mod is only available on an external site. Open its page to install it manually.");
  const name = path.basename(it.version.file_name || `${it.mod.slug}.jar`).replace(/[^\w.\- ()+]/g, "_");
  if (!name || name.startsWith(".")) throw new Error("Unsafe file name");
  const r = await api(c, it.download_url, { headers: { Accept: "application/octet-stream" } });
  if (!r.ok) throw new Error(`Download failed (${r.status})`);
  const buf = Buffer.from(await r.arrayBuffer());
  if (it.version.sha256 && crypto.createHash("sha256").update(buf).digest("hex") !== it.version.sha256.toLowerCase()) throw new Error("Checksum mismatch, file discarded");
  fs.mkdirSync(dir, { recursive: true });
  const target = path.join(path.resolve(dir), name);
  if (path.dirname(target) !== path.resolve(dir)) throw new Error("Unsafe path");
  fs.writeFileSync(target + ".part", buf); fs.renameSync(target + ".part", target);
  return target;
}

async function once() {
  const c = load();
  if (!c.token) { log("No token yet. Run: node modplatform-companion.mjs setup"); return false; }
  let r; try { r = await api(c, "/api/v1/sync/queue"); } catch (e) { log("Server not reachable:", e.message); return true; }
  if (r.status === 401) { log("Token invalid or revoked. Create a new one and run setup."); return false; }
  if (!r.ok) { log("Queue request failed", r.status); return true; }
  const { items } = await r.json();
  if (items.length) log(`${items.length} item(s) in queue`);
  for (const it of items) {
    try { const t = await install(c, it); log("Installed", it.mod.name, "->", t); await ack(c, it.id, "done"); }
    catch (e) { log("Failed", it.mod.name, "-", e.message); await ack(c, it.id, "failed", e.message); }
  }
  return true;
}

const cmd = process.argv[2] || "run";
if (cmd === "setup") await setup();
else if (cmd === "once") await once();
else if (cmd === "run") { log("ModPlatform companion running. Ctrl+C to stop."); for (;;) { if (!(await once())) process.exit(1); await new Promise((r) => setTimeout(r, Math.max(1, load().intervalMinutes) * 60_000)); } }
else console.log("Usage: node modplatform-companion.mjs [setup|once|run]");
