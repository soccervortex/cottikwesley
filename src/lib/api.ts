import { NextRequest, NextResponse } from "next/server";
export const json = (d: unknown, status = 200) => NextResponse.json(d, { status });
export function authed(req: NextRequest) {
  const t = (req.headers.get("authorization") || "").replace(/^Bearer /, "");
  return !!t && t === (process.env.API_TOKEN || "devtoken");
}
export const unauthorized = () => json({ error: "unauthorized" }, 401);
