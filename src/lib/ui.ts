export const fmt = (n: number) => (n >= 1e9 ? (n / 1e9).toFixed(1) + "B" : n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1) + "k" : String(n));
export const mb = (b: number | null) => (b == null ? "n/a" : b >= 1e6 ? (b / 1e6).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1000)) + " KB");
export const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
export function ago(iso: string) {
  const t = new Date(iso.includes("T") ? iso : iso.replace(" ", "T") + "Z").getTime(), s = Math.max(1, (Date.now() - t) / 1000);
  const u: [number, string][] = [[31536000, "year"], [2592000, "month"], [86400, "day"], [3600, "hour"], [60, "minute"]];
  for (const [n, l] of u) if (s >= n) { const v = Math.floor(s / n); return `${v} ${l}${v > 1 ? "s" : ""} ago`; }
  return "just now";
}
export const dateOf = (iso: string) => new Date(iso.includes("T") ? iso : iso.replace(" ", "T") + "Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
export const iconUrl = (m: { icon_file: string | null; icon_url?: string | null; slug: string }) => m.icon_url || (m.icon_file ? `/api/v1/media/${m.slug}` : null);
const FILE = /\.(jar|zip|rar|7z|cs|mod|package|ts4script|dll|pak|smod)(\?|$)|releases\/download|cdn\.modrinth\.com|assets\.umod\.org/i;
/** True when the stored link is the file itself, false when it only leads to the original page. */
export const isDirect = (u: string | null | undefined) => !!u && FILE.test(u);
export const ORIGINS: Record<string, string> = { modrinth: "Modrinth", github: "GitHub", umod: "uMod", steam: "Steam Workshop" };
/** Readable license name. Imported mods sometimes only carry a pointer such as "See repository" or an SPDX LicenseRef. */
export const licenseLabel = (l: string) => { const x = (l || "").replace(/^LicenseRef-/, "").replace(/-/g, " ").trim(); if (!x) return "Not stated by the author (see the original page)"; return /^see /i.test(x) ? `${x} (terms are set by the author)` : x; };
