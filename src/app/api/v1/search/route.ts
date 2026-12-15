import { NextRequest } from "next/server";
import { json } from "@/lib/api";
import { searchMods } from "@/lib/queries";
import { publicMod } from "@/lib/present";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const { total, rows } = await searchMods({ q: p.get("q") || "", game: p.get("game") || "", category: p.get("category") || "", loader: p.get("loader") || "", version: p.get("version") || "", sort: p.get("sort") || "", per: Number(p.get("limit") || 20), page: Number(p.get("page") || 1) });
  return json({ query: p.get("q"), total, results: rows.map(publicMod) });
}
