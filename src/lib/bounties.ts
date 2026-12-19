import { db } from "./db";
import { stripeApi } from "./stripe";

/** Share of a released bounty that the platform keeps. Tips are always 0%. */
export const BOUNTY_FEE_PERCENT = Math.min(30, Math.max(0, Number(process.env.BOUNTY_FEE_PERCENT ?? 10)));
export const MIN_PLEDGE_CENTS = 100;
export type Bounty = { id: number; requester_id: number; requester: string; game_slug: string; game: string; title: string; description: string; status: string; claimed_by: number | null; claimer: string | null; mod_id: number | null; mod_slug: string | null; created_at: string; held: number };
const SEL = `SELECT b.*,u.username AS requester,g.name AS game,c.username AS claimer,m.slug AS mod_slug,
  COALESCE((SELECT SUM(cents) FROM bounty_pledges p WHERE p.bounty_id=b.id AND p.status IN ('held','released')),0) AS held
  FROM bounties b JOIN users u ON u.id=b.requester_id JOIN games g ON g.slug=b.game_slug LEFT JOIN users c ON c.id=b.claimed_by LEFT JOIN mods m ON m.id=b.mod_id`;
export const listBounties = async (game?: string) => (await db().prepare(`${SEL} ${game ? "WHERE b.game_slug=?" : ""} ORDER BY (b.status='open') DESC, held DESC, b.id DESC LIMIT 100`).all(...(game ? [game] : []))) as Bounty[];
export const bountyById = async (id: number) => (await db().prepare(`${SEL} WHERE b.id=?`).get(id)) as Bounty | undefined;

/** State machine: open -> claimed -> delivered -> paid. Cancel (before delivery) or reject refunds all held pledges. */
export async function refundAll(id: number) {
  const ps = (await db().prepare("SELECT id,payment_intent FROM bounty_pledges WHERE bounty_id=? AND status='held'").all(id)) as { id: number; payment_intent: string | null }[];
  for (const p of ps) {
    if (p.payment_intent && process.env.STRIPE_SECRET_KEY) await stripeApi("POST", "/refunds", { payment_intent: p.payment_intent }, `bounty-refund-${p.id}`);
    await db().prepare("UPDATE bounty_pledges SET status='refunded' WHERE id=?").run(p.id);
  }
  await db().prepare("UPDATE bounties SET status='cancelled',updated_at=mp_now() WHERE id=?").run(id);
  return ps.length;
}
/** Pays the creator: one transfer of all held pledges minus the fee, idempotent per bounty. Needs the creator's connected account to be ready. */
export async function release(id: number): Promise<{ ok: true; cents: number } | { ok: false; error: string }> {
  const b = await bountyById(id); if (!b?.claimed_by) return { ok: false, error: "No creator to pay" };
  const c = (await db().prepare("SELECT stripe_account,connect_ready FROM users WHERE id=?").get(b.claimed_by)) as { stripe_account: string | null; connect_ready: number };
  if (!c.stripe_account || !c.connect_ready) return { ok: false, error: "The creator has not finished payout setup yet. Payment is kept until they do." };
  const held = Number((await db().prepare("SELECT COALESCE(SUM(cents),0) s FROM bounty_pledges WHERE bounty_id=? AND status='held'").get(id) as { s: number }).s);
  const cents = Math.floor(held * (100 - BOUNTY_FEE_PERCENT) / 100);
  if (cents <= 0) return { ok: false, error: "Nothing is held for this bounty" };
  const t = await stripeApi("POST", "/transfers", { amount: String(cents), currency: "eur", destination: c.stripe_account, description: `ModPlatform bounty #${id}`, "metadata[bounty_id]": String(id) }, `bounty-${id}`);
  await db().tx(async () => {
    await db().prepare("UPDATE bounty_pledges SET status='released',transfer_id=? WHERE bounty_id=? AND status='held'").run(t.id, id);
    await db().prepare("UPDATE bounties SET status='paid',paid_at=mp_now(),updated_at=mp_now() WHERE id=?").run(id);
  });
  return { ok: true, cents };
}
