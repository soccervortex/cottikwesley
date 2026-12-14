import { NextRequest } from "next/server";
import { json } from "@/lib/api";
import { searchMods } from "@/lib/store";
export function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const r = searchMods(p.get("q") || "", p.get("category") || "", p.get("game") || "");
  return json({ query: p.get("q"), total: r.length, results: r });
}
