import { NextRequest } from "next/server";
import { fail, json } from "@/lib/api";
import { resolveInstall } from "@/lib/deps";
export const dynamic = "force-dynamic";
/** GET ?slug=&version=&loader=&gv=&installed=slug:ver,slug:ver
 *  Returns the install plan: the mod, every required dependency (newest compatible version), optional extras and conflicts. */
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams, slug = p.get("slug") || "";
  if (!slug) return fail("slug required");
  const installed = (p.get("installed") || "").split(",").map((x) => x.split(":")).filter((x) => x[0] && x[1]).slice(0, 200).map(([slug, version]) => ({ slug, version }));
  const r = await resolveInstall(slug, { version: p.get("version") || undefined, loader: p.get("loader") || undefined, gameVersion: p.get("gv") || undefined, installed });
  if (!r.root) return fail("No downloadable version for this mod", 404);
  const strip = ({ filePath, ...x }: (typeof r.items)[number]) => x;
  return json({ mod: strip(r.root), dependencies: r.items.map(strip), optional: r.plan.optional, conflicts: r.plan.conflicts, ok: r.plan.conflicts.length === 0 });
}
