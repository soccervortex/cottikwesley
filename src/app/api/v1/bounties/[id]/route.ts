import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { actor, body, fail, json, str } from "@/lib/api";
import { allow } from "@/lib/auth";
import { bountyById, MIN_PLEDGE_CENTS, refundAll, release } from "@/lib/bounties";
import { createPledgeCheckout } from "@/lib/stripe";
export const dynamic = "force-dynamic";
export async function GET(_: NextRequest, { params }: { params: { id: string } }) {
  const b = await bountyById(Number(params.id)); return b ? json({ bounty: b }) : fail("not found", 404);
}
/** POST {action}: pledge {cents} | claim | deliver {mod} | accept | reject | cancel | release (admin) */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const u = await actor(req); if (!u) return fail("Log in first", 401);
  const id = Number(params.id), b = await bountyById(id); if (!b) return fail("not found", 404);
  const x = await body(req), staff = u.role === "admin", d = db();
  try {
    switch (x.action) {
      case "pledge": {
        const cents = Math.round(Number(x.cents)); if (!Number.isInteger(cents) || cents < MIN_PLEDGE_CENTS || cents > 500_000) return fail(`Pledge between 1 and 5000 EUR`);
        if (!["open", "claimed"].includes(b.status)) return fail("This bounty no longer takes pledges");
        if (!allow("pledge:" + u.id, 10, 3600_000)) return fail("Too many attempts", 429);
        const pid = Number((await d.prepare("INSERT INTO bounty_pledges(bounty_id,user_id,cents) VALUES(?,?,?)").run(id, u.id, cents)).lastInsertRowid);
        const s = await createPledgeCheckout(pid, id, cents, b.title);
        if (!s.configured) { await d.prepare("DELETE FROM bounty_pledges WHERE id=?").run(pid); return fail("Payments are not enabled yet", 501); }
        return s.url ? json({ url: s.url }) : fail(s.error || "Checkout failed", 502);
      }
      case "claim": if (b.status !== "open") return fail("Not open"); if (b.requester_id === u.id) return fail("You cannot claim your own bounty");
        await d.prepare("UPDATE bounties SET status='claimed',claimed_by=?,updated_at=mp_now() WHERE id=? AND status='open'").run(u.id, id); return json({ ok: true });
      case "deliver": {
        if (b.status !== "claimed" || b.claimed_by !== u.id) return fail("Only the creator who claimed this can deliver");
        const m = (await d.prepare("SELECT id FROM mods WHERE slug=? AND author_id=? AND status='approved' AND game_slug=?").get(str(x.mod, 80), u.id, b.game_slug)) as { id: number } | undefined;
        if (!m) return fail("Pick one of your published mods for this game");
        await d.prepare("UPDATE bounties SET status='delivered',mod_id=?,delivered_at=mp_now(),updated_at=mp_now() WHERE id=?").run(m.id, id); return json({ ok: true });
      }
      case "accept": {
        if (b.status !== "delivered" || (b.requester_id !== u.id && !staff)) return fail("Only the requester can accept a delivered bounty");
        const r = await release(id); return r.ok ? json({ ok: true, paidCents: r.cents }) : json({ ok: true, pending: r.error });
      }
      case "release": { if (!staff) return fail("forbidden", 403); const r = await release(id); return r.ok ? json({ ok: true, paidCents: r.cents }) : fail(r.error); }
      case "reject": if (b.status !== "delivered" || (b.requester_id !== u.id && !staff)) return fail("Not allowed");
        await d.prepare("UPDATE bounties SET status='claimed',mod_id=NULL,updated_at=mp_now() WHERE id=?").run(id); return json({ ok: true });
      case "cancel": if (!["open", "claimed"].includes(b.status) || (b.requester_id !== u.id && !staff)) return fail("Not allowed");
        return json({ ok: true, refunded: await refundAll(id) });
      default: return fail("Unknown action");
    }
  } catch (e) { console.error("[bounty]", e); return fail(e instanceof Error ? e.message : "error", 502); }
}
