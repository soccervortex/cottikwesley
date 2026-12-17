import { normalizeGithubUrl } from "@/lib/github";
const srcOf = (v: unknown) => { const t = typeof v === "string" ? v.trim() : ""; if (!t) return ""; if (/^https?:\/\/(www\.)?github\.com\//i.test(t) || /^[\w.-]+\/[\w.-]+$/.test(t)) return normalizeGithubUrl(t); return t.length <= 200 && /^https?:\/\//i.test(t) ? t : null; };
import { NextRequest } from "next/server";
import { actor, body, fail, json, str } from "@/lib/api";
import { searchMods } from "@/lib/queries";
import { createMod } from "@/lib/mods";
import { mailEnabled } from "@/lib/mail";
import { stripeEnabled } from "@/lib/stripe";
import { publicMod } from "@/lib/present";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const { total, rows } = await searchMods({ q: p.get("q") || "", game: p.get("game") || "", category: p.get("category") || "", loader: p.get("loader") || "", version: p.get("version") || "", tag: p.get("tag") || "", sort: p.get("sort") || "", per: Number(p.get("limit") || 20), page: p.get("offset") ? Math.floor(Number(p.get("offset")) / Math.max(1, Number(p.get("limit") || 20))) + 1 : Number(p.get("page") || 1) });
  return json({ total, mods: rows.map(publicMod) });
}
export async function POST(req: NextRequest) {
  const u = await actor(req); if (!u) return fail("Log in first", 401);
  if (mailEnabled() && !u.email_verified && u.role === "user") return fail("Confirm your email address first (see Settings).", 403);
  const b = await body(req);
  const src = srcOf(b.source_url); if (src === null) return fail("Source URL must be a GitHub repository, for example https://github.com/owner/repo");
  const r = await createMod(u.id, { name: str(b.name, 80), summary: str(b.summary, 200), description: str(b.description, 20000), category: str(b.category, 30), game: str(b.game, 40).toLowerCase(), license: str(b.license, 40), source_url: src, issues_url: str(b.issues_url, 200), premium: !!b.premium && stripeEnabled() }, u.role === "admin");
  if ("error" in r) return fail(r.error);
  return json(r, 201);
}
