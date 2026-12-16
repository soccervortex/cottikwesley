// Generates logo/favicon/OG assets from the SVG below. Run: npx tsx scripts/icons.ts
import sharp from "sharp";
import fs from "node:fs";
const LOGO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c86ff"/><stop offset="1" stop-color="#4b3fd8"/></linearGradient></defs><rect width="512" height="512" rx="112" fill="url(#g)"/><rect x="76" y="270" width="168" height="168" rx="34" fill="#fff" opacity=".6"/><rect x="268" y="270" width="168" height="168" rx="34" fill="#fff" opacity=".85"/><rect x="172" y="74" width="168" height="168" rx="34" fill="#fff"/></svg>`;
fs.writeFileSync("src/app/icon.svg", LOGO);
fs.writeFileSync("public/logo.svg", LOGO);
const png = (n: number) => sharp(Buffer.from(LOGO)).resize(n, n).png({ compressionLevel: 9 }).toBuffer();
(async () => {
  for (const n of [48, 96, 192, 512]) fs.writeFileSync(`public/icons/icon-${n}.png`, await png(n));
  fs.writeFileSync("src/app/apple-icon.png", await sharp(Buffer.from(LOGO.replace('rx="112"', 'rx="0"'))).resize(180, 180).png().toBuffer());
  // ICO container with PNG payloads (16, 32, 48)
  const sizes = [16, 32, 48], imgs = await Promise.all(sizes.map(png));
  const head = Buffer.alloc(6 + 16 * sizes.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
  let off = head.length;
  sizes.forEach((s, i) => { const o = 6 + i * 16; head[o] = s; head[o + 1] = s; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(imgs[i].length, o + 8); head.writeUInt32LE(off, o + 12); off += imgs[i].length; });
  fs.writeFileSync("src/app/favicon.ico", Buffer.concat([head, ...imgs]));
  const inner = LOGO.replace(/^<svg[^>]*>/, "").replace("</svg>", "");
  const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="#08090b"/><circle cx="1050" cy="80" r="360" fill="#4b3fd8" opacity=".18"/><svg x="90" y="90" width="150" height="150" viewBox="0 0 512 512">${inner}</svg><text x="90" y="360" font-family="DejaVu Sans, Arial, sans-serif" font-weight="700" font-size="84" fill="#f4f5f7">ModPlatform</text><text x="90" y="440" font-family="DejaVu Sans, Arial, sans-serif" font-size="40" fill="#aab1c0">Discover and share game mods</text><text x="90" y="520" font-family="DejaVu Sans, Arial, sans-serif" font-size="28" fill="#8b95ff">Scanned files · Fair creator payouts · Fast search</text></svg>`;
  const ogb = await sharp(Buffer.from(og)).png().toBuffer();
  fs.writeFileSync("src/app/opengraph-image.png", ogb); fs.writeFileSync("src/app/twitter-image.png", ogb);
})();
