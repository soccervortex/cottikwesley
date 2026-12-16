import fs from "node:fs";
import path from "node:path";
export const dynamic = "force-dynamic";
export function GET() {
  const f = path.join(process.cwd(), "companion", "modplatform-companion.mjs");
  if (!fs.existsSync(f)) return new Response("Not available", { status: 404 });
  return new Response(fs.readFileSync(f), { headers: { "Content-Type": "text/javascript; charset=utf-8", "Content-Disposition": 'attachment; filename="modplatform-companion.mjs"' } });
}
