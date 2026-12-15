import crypto from "node:crypto";
import { db } from "./db";

/** Claim flow for mods the platform imported. See docs/CLAIMS.md. */
export const OBJECTION_DAYS = 7;
type ModRow = { id: number; slug: string; origin: string | null; origin_id: string | null; origin_url: string; claimed: number; author_id: number; imported: number };
const modRow = async (slug: string) => await db().prepare("SELECT m.id,m.slug,m.origin,m.origin_id,m.origin_url,m.claimed,m.author_id,u.imported FROM mods m JOIN users u ON u.id=m.author_id WHERE m.slug=?").get(slug) as ModRow | undefined;

export async function startClaim(userId: number, slug: string): Promise<{ id: number; code: string } | { error: string }> {
  const m = await modRow(slug);
  if (!m || !m.origin) return { error: "Only imported mods can be claimed" };
  if (!m.imported || m.claimed) return { error: "This mod already belongs to an account" };
  if (m.author_id === userId) return { error: "This mod is already yours" };
  const open = (await db().prepare("SELECT id,code FROM claims WHERE user_id=? AND mod_id=? AND status IN ('started','review','verified')").get(userId, m.id)) as { id: number; code: string } | undefined;
  if (open) return open;
  if (((await db().prepare("SELECT COUNT(*) n FROM claims WHERE user_id=? AND status IN ('started','review','verified')").get(userId)) as { n: number }).n >= 10) return { error: "Too many open claims. Wait for a decision first." };
  const code = "modplatform-claim-" + crypto.randomBytes(6).toString("hex");
  const r = await db().prepare("INSERT INTO claims(mod_id,user_id,code) VALUES(?,?,?)").run(m.id, userId, code);
  return { id: Number(r.lastInsertRowid), code };
}

async function getText(url: string, headers: Record<string, string> = {}) {
  const r = await fetch(url, { headers: { "User-Agent": "ModPlatform-claim-check", ...headers }, signal: AbortSignal.timeout(15000) });
  return r.ok ? r.text() : "";
}
/** Looks for the code in the public description of the original page. Only fixed API hosts are contacted. */
async function codeOnSource(origin: string, originId: string, code: string): Promise<boolean | null> {
  try {
    if (origin === "modrinth" && /^[A-Za-z0-9]{6,12}$/.test(originId)) return (await getText(`https://api.modrinth.com/v2/project/${originId}`)).includes(code);
    if (origin === "github" && /^[\w.-]+\/[\w.-]+$/.test(originId)) {
      const t = (await getText(`https://api.github.com/repos/${originId}`, { Accept: "application/vnd.github+json" })) + (await getText(`https://api.github.com/repos/${originId}/readme`, { Accept: "application/vnd.github.raw" }));
      return t.includes(code);
    }
  } catch { return false; }
  return null; // no automatic check for this source
}

/** Auto check where the source has a public API, otherwise queue for manual admin review with the proof text. */
export async function verifyClaim(id: number, userId: number, proof: string): Promise<{ status: string; message: string }> {
  const c = await db().prepare("SELECT c.*,m.origin,m.origin_id FROM claims c JOIN mods m ON m.id=c.mod_id WHERE c.id=? AND c.user_id=?").get(id, userId) as { id: number; code: string; status: string; origin: string; origin_id: string } | undefined;
  if (!c) return { status: "error", message: "Claim not found" };
  if (!["started", "review"].includes(c.status)) return { status: c.status, message: "Already " + c.status };
  const found = await codeOnSource(c.origin, c.origin_id, c.code);
  if (found === true) { await db().prepare("UPDATE claims SET status='verified',method='code',verified_at=datetime('now') WHERE id=?").run(id); return { status: "verified", message: `Code found. Objection window of ${OBJECTION_DAYS} days started, then a moderator confirms.` }; }
  if (found === false) return { status: "started", message: "Code not found in the description yet. Add it, wait a minute and try again." };
  if (proof.length < 10) return { status: "started", message: "No automatic check for this source. Put the code in your original page description or profile and describe where, so a moderator can check." };
  await db().prepare("UPDATE claims SET status='review',method='manual',proof=? WHERE id=?").run(proof.slice(0, 1000), id);
  return { status: "review", message: "Sent to a moderator for manual review." };
}

export async function objectToClaim(id: number, userId: number, text: string): Promise<string | null> {
  if (text.length < 10) return "Explain your objection in at least 10 characters";
  const c = await db().prepare("SELECT status,user_id FROM claims WHERE id=?").get(id) as { status: string; user_id: number } | undefined;
  if (!c || !["review", "verified"].includes(c.status)) return "No open claim";
  if (c.user_id === userId) return "You cannot object to your own claim";
  await db().prepare("INSERT INTO claim_objections(claim_id,user_id,text) VALUES(?,?,?)").run(id, userId, text.slice(0, 1000));
  return null;
}

/** Moderator decision. Approving moves the mod (and keeps it moved when the catalog reloads). */
export async function decideClaim(id: number, approve: boolean, note: string): Promise<string | null> {
  const c = await db().prepare("SELECT mod_id,user_id,status FROM claims WHERE id=?").get(id) as { mod_id: number; user_id: number; status: string } | undefined;
  if (!c || !["review", "verified"].includes(c.status)) return "Claim is not awaiting a decision";
  if (approve) {
    const m = await db().prepare("SELECT claimed FROM mods WHERE id=?").get(c.mod_id) as { claimed: number };
    if (m.claimed) return "Mod was already claimed";
    await db().prepare("UPDATE mods SET author_id=?,claimed=1,updated_at=datetime('now') WHERE id=?").run(c.user_id, c.mod_id);
    await db().prepare("UPDATE claims SET status='rejected',admin_note='Another claim was approved',decided_at=datetime('now') WHERE mod_id=? AND id<>? AND status IN ('started','review','verified')").run(c.mod_id, id);
  }
  await db().prepare("UPDATE claims SET status=?,admin_note=?,decided_at=datetime('now') WHERE id=?").run(approve ? "approved" : "rejected", note.slice(0, 500), id);
  return null;
}
