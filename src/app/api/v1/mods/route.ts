import { NextRequest } from "next/server";
import { json } from "@/lib/api";
import { searchMods } from "@/lib/store";
export function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const all = searchMods("", p.get("category") || "", p.get("game") || "");
  const limit = Math.min(100, Number(p.get("limit") || 20)), offset = Number(p.get("offset") || 0);
  return json({ total: all.length, mods: all.slice(offset, offset + limit) });
}
