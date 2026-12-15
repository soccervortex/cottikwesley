/** npm run batch:split <file.jsonl> [--size 200] [--out dir]  Splits a big batch into numbered parts so a run can be interrupted and resumed. */
import fs from "node:fs";
import path from "node:path";
const a = process.argv.slice(2), file = a.find((x) => !x.startsWith("--") && x !== a[a.indexOf("--size") + 1] && x !== a[a.indexOf("--out") + 1]);
const size = Number(a[a.indexOf("--size") + 1]) || 200, out = a.includes("--out") ? a[a.indexOf("--out") + 1] : undefined;
if (!file || !fs.existsSync(file)) { console.error("usage: npm run batch:split <file.jsonl> [--size 200] [--out dir]"); process.exit(1); }
const lines = fs.readFileSync(file, "utf8").split("\n").filter((l) => l.trim());
const dir = out || path.join(path.dirname(file), path.basename(file, ".jsonl") + ".parts"); fs.mkdirSync(dir, { recursive: true });
const games = lines.filter((l) => /"type"\s*:\s*"game"/.test(l)), rest = lines.filter((l) => !/"type"\s*:\s*"game"/.test(l));
const chunks: string[][] = []; for (let i = 0; i < rest.length; i += size) chunks.push(rest.slice(i, i + size));
if (games.length) chunks.unshift(games);
chunks.forEach((c, i) => fs.writeFileSync(path.join(dir, `part-${String(i + 1).padStart(4, "0")}.jsonl`), c.join("\n") + "\n"));
console.log(`${lines.length} records -> ${chunks.length} parts in ${dir}. Run: npm run batch:import ${dir}  (rerun the same command after an interruption: finished records are skipped)`);
