import { NextRequest, NextResponse } from "next/server";
/** CSRF protection for the JSON API: state changing requests that carry cookies must come from this site.
 *  Bearer token requests and signed webhooks are not cookie based and are exempt. */
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (["GET", "HEAD", "OPTIONS"].includes(req.method) || pathname.startsWith("/api/v1/webhooks/")) return NextResponse.next();
  if ((req.headers.get("authorization") || "").startsWith("Bearer ")) return NextResponse.next();
  const origin = req.headers.get("origin"), host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  let ok = true;
  if (origin) { try { ok = new URL(origin).host === host; } catch { ok = false; } }
  else if (req.headers.get("sec-fetch-site") === "cross-site") ok = false;
  return ok ? NextResponse.next() : NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
}
export const config = { matcher: "/api/:path*" };
