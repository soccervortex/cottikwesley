import { json } from "@/lib/api";
import { db } from "@/lib/store";
export function GET(_: Request, { params }: { params: { slug: string } }) {
  const m = db.mods.find((x) => x.slug === params.slug);
  return m ? json(m) : json({ error: "not found" }, 404);
}
