import { db } from "./db";
import { cmpVersion } from "./deps-core";
import { PLUS_PRICE_CENTS } from "./stripe";
import { creatorShare } from "./revenue";

export const isPlus = (u: { plan: string } | null | undefined) => !!u && u.plan === "plus";
/** Plus perk "no ads": the platform shows no ads to Plus members. Ads are off everywhere until ADS_ENABLED=1 is set (no ad network is wired in yet). */
export const showAds = (u: { plan: string } | null | undefined) => process.env.ADS_ENABLED === "1" && !isPlus(u);

export type Update = { slug: string; installed: string; latest: string; fileName: string; downloadUrl: string };
/** Plus perk "automatic mod updates": newer clean releases for the installed list. */
export async function updatesFor(installed: { slug: string; version: string }[], loader?: string, gv?: string): Promise<Update[]> {
  const out: Update[] = [];
  for (const i of installed.slice(0, 200)) {
    const rows = (await db().prepare("SELECT v.version,v.file_name,v.loaders,v.game_versions FROM versions v JOIN mods m ON m.id=v.mod_id WHERE m.slug=? AND m.status='approved' AND v.scan_status='clean' AND v.channel='release' ORDER BY v.id DESC LIMIT 20").all(i.slug)) as { version: string; file_name: string; loaders: string; game_versions: string }[];
    const ok = rows.filter((r) => (!loader || JSON.parse(r.loaders).some((l: string) => l.toLowerCase() === loader.toLowerCase())) && (!gv || JSON.parse(r.game_versions).includes(gv)));
    const best = ok.sort((a, b) => cmpVersion(b.version, a.version))[0];
    if (best && cmpVersion(best.version, i.version) > 0) out.push({ slug: i.slug, installed: i.version, latest: best.version, fileName: best.file_name, downloadUrl: `/api/v1/download?slug=${encodeURIComponent(i.slug)}&version=${encodeURIComponent(best.version)}` });
  }
  return out;
}

const month = (d = new Date()) => d.toISOString().slice(0, 7);
export const PAYOUT_SCHEDULE = { compute: "1st to 3rd of the month for the previous month", transfer: "after computation, when your total is at least the minimum payout and your Stripe account is ready", stripeToBank: "Stripe pays out to your bank monthly on day 1 (Express account schedule)" };
export type Analytics = { days: { day: string; count: number }[]; monthDownloads: number; plusDownloads: number; poolCents: number; poolDownloads: number; estCents: number; rpm: number; share: number; tipsCents: number; payouts: { period: string; cents: number; status: string }[]; nextPayout: string; minPayoutCents: number; perMod: { slug: string; name: string; today: number; month: number }[] };
/** Transparent creator numbers. The pool is the current monthly Plus revenue (active subscriptions x 5 EUR); the estimate is your share of Plus-mod downloads times the 70% to 75% creator share. */
export async function creatorAnalytics(userId: number): Promise<Analytics> {
  const d = db(), m = month(), today = new Date().toISOString().slice(0, 10);
  const days = ((await d.prepare("SELECT day,SUM(count) c FROM download_stats WHERE mod_id IN (SELECT id FROM mods WHERE author_id=?) AND day>=? GROUP BY day").all(userId, new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10))) as { day: string; c: number }[]);
  const map = new Map(days.map((r) => [r.day, Number(r.c)])), series = Array.from({ length: 30 }, (_, i) => { const dd = new Date(Date.now() - (29 - i) * 86400000).toISOString().slice(0, 10); return { day: dd, count: map.get(dd) ?? 0 }; });
  const num = async (sql: string, ...a: unknown[]) => Number(((await d.prepare(sql).get(...a)) as { n: number | null }).n ?? 0);
  const monthDownloads = await num("SELECT COALESCE(SUM(s.count),0) n FROM download_stats s JOIN mods m ON m.id=s.mod_id WHERE m.author_id=? AND substr(s.day,1,7)=?", userId, m);
  const plusDownloads = await num("SELECT COALESCE(SUM(s.count),0) n FROM download_stats s JOIN mods m ON m.id=s.mod_id WHERE m.author_id=? AND m.premium=1 AND substr(s.day,1,7)=?", userId, m);
  const poolDownloads = await num("SELECT COALESCE(SUM(s.count),0) n FROM download_stats s JOIN mods m ON m.id=s.mod_id WHERE m.premium=1 AND substr(s.day,1,7)=?", m);
  const poolCents = (await num("SELECT COUNT(*) n FROM subscriptions WHERE status IN ('active','trialing')")) * PLUS_PRICE_CENTS;
  const share = creatorShare(plusDownloads), estCents = poolDownloads ? Math.floor(Math.floor(poolCents * plusDownloads / poolDownloads) * share) : 0;
  const perMod = ((await d.prepare("SELECT m.slug,m.name,COALESCE((SELECT count FROM download_stats WHERE mod_id=m.id AND day=?),0) dl_today,COALESCE((SELECT SUM(count) FROM download_stats WHERE mod_id=m.id AND substr(day,1,7)=?),0) dl_month FROM mods m WHERE m.author_id=? AND m.status='approved' ORDER BY dl_month DESC LIMIT 50").all(today, m, userId)) as { slug: string; name: string; dl_today: number; dl_month: number }[]).map((r) => ({ slug: r.slug, name: r.name, today: Number(r.dl_today), month: Number(r.dl_month) }));
  const nd = new Date(); nd.setUTCMonth(nd.getUTCMonth() + 1, 1);
  return { days: series, monthDownloads, plusDownloads, poolCents, poolDownloads, estCents, rpm: monthDownloads ? Math.round((estCents / monthDownloads) * 1000) : 0, share, tipsCents: await num("SELECT COALESCE(SUM(cents),0) n FROM tips WHERE creator_id=? AND status='paid'", userId),
    payouts: (await d.prepare("SELECT period,cents,status FROM payouts WHERE creator_id=? ORDER BY id DESC LIMIT 12").all(userId)) as Analytics["payouts"], nextPayout: nd.toISOString().slice(0, 10), minPayoutCents: Number(process.env.MIN_PAYOUT_CENTS || 1000), perMod };
}
