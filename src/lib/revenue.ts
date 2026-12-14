/** Creator share: 70% base, 75% for creators with >= 100k monthly downloads. */
export function creatorShare(monthlyDownloads: number) { return monthlyDownloads >= 100_000 ? 0.75 : 0.7; }
export function splitRevenue(grossCents: number, monthlyDownloads: number) {
  const creator = Math.floor(grossCents * creatorShare(monthlyDownloads));
  return { gross: grossCents, creator, platform: grossCents - creator };
}
/** Pool of subscription revenue distributed by download share. */
export function distributePool(poolCents: number, downloads: Record<string, number>) {
  const total = Object.values(downloads).reduce((a, b) => a + b, 0) || 1;
  return Object.fromEntries(Object.entries(downloads).map(([id, d]) => [id, splitRevenue(Math.floor(poolCents * d / total), d)]));
}
