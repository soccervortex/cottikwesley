import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { PUBLIC } from "./common";
/** Generated grass block icon (Minecraft has no free icon): an isometric cube drawn cell by cell with a deterministic pixel pattern. */
export async function minecraftIcon(): Promise<string> {
  const rel = "media/games/minecraft-icon.webp", dest = path.join(PUBLIC, rel);
  if (fs.existsSync(dest)) return "/" + rel;
  const rnd = (n: number) => ((Math.imul(n + 1, 2654435761) >>> 0) >>> 8) % 100;
  const A = 14, B = 7, C = 14;
  const face = (P: (i: number, j: number) => [number, number], color: (i: number, j: number) => string) => {
    let o = "";
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) o += `<polygon points="${[[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([x, y]) => P(x, y).join(",")).join(" ")}" fill="${color(i, j)}" stroke="${color(i, j)}" stroke-width=".6"/>`;
    return o;
  };
  const top = (i: number, j: number) => ["#5fae3a", "#58a335", "#6bba43", "#4f952f"][rnd(i * 8 + j) % 4];
  const side = (shade: number) => (i: number, j: number) => { const c = j < 2 ? ["#5fae3a", "#4f952f", "#58a335"][rnd(i * 9 + j + 5) % 3] : ["#8c5b36", "#7b4d2b", "#6d4425", "#97663c"][rnd(i * 9 + j + 7) % 4]; return shade ? shadeHex(c, shade) : c; };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" fill="#16221a"/><g transform="translate(256 256) scale(1.45) translate(-256 -172)">
  ${face((i, j) => [144 + A * i, 116 + B * i + C * j], side(-0.18))}${face((i, j) => [256 + A * i, 172 - B * i + C * j], side(-0.34))}${face((i, j) => [256 + A * (i - j), 60 + B * (i + j)], top)}</g></svg>`;
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  await sharp(Buffer.from(svg)).resize(256, 256).webp({ quality: 82 }).toFile(dest);
  return "/" + rel;
}
function shadeHex(h: string, k: number) { const n = parseInt(h.slice(1), 16); const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * (1 + k)))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }
