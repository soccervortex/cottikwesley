import { NextRequest, NextResponse } from "next/server";
import { CORS_ORIGINS, LEGACY_HOSTS, SITE_URL } from "@/lib/site";
/** CSRF protection for the JSON API: state changing requests that carry cookies must come from this site.
 *  Bearer token requests and signed webhooks are not cookie based and are exempt. */
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const reqHost = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "").toLowerCase();
  // Domain migration: the old host permanently redirects to the primary domain (path and query kept).
  if (LEGACY_HOSTS.includes(reqHost)) return NextResponse.redirect(SITE_URL + pathname + req.nextUrl.search, 308);
  if (!pathname.startsWith("/api/")) return NextResponse.next();
  const origin0 = req.headers.get("origin")?.toLowerCase();
  const corsOk = !!origin0 && CORS_ORIGINS.includes(origin0);
  if (req.method === "OPTIONS" && pathname.startsWith("/api/") && corsOk) return new NextResponse(null, { status: 204, headers: { "Access-Control-Allow-Origin": origin0!, "Access-Control-Allow-Methods": "GET,OPTIONS", "Access-Control-Allow-Headers": "Authorization,Content-Type", Vary: "Origin" } });
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) { const r = NextResponse.next(); if (corsOk && pathname.startsWith("/api/")) { r.headers.set("Access-Control-Allow-Origin", origin0!); r.headers.append("Vary", "Origin"); } return r; }
  if (pathname.startsWith("/api/v1/webhooks/")) return NextResponse.next();
  if ((req.headers.get("authorization") || "").startsWith("Bearer ")) return NextResponse.next();
  const origin = req.headers.get("origin"), host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  let ok = true;
  if (origin) { try { ok = new URL(origin).host === host; } catch { ok = false; } }
  else if (req.headers.get("sec-fetch-site") === "cross-site") ok = false;
  return ok ? NextResponse.next() : NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
}
export const config = { matcher: ["/api/:path*", "/((?!_next/|favicon.ico|icon.svg|robots.txt).*)"] };
