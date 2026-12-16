import fs from "node:fs";
import path from "node:path";
export const dynamic = "force-dynamic";
export function GET() {
  const candidates = [
    process.env.MODPLATFORM_COMPANION_BINARY,
    path.join(process.cwd(), "companion-rs", "target", "release", "modplatform-companion.exe"),
    path.join(process.cwd(), "companion-rs", "dist", "modplatform-companion.exe"),
  ].filter(Boolean) as string[];
  const f = candidates.find((candidate) => fs.existsSync(candidate));
  if (!f) return new Response("Companion release is not installed on this deployment. Build companion-rs first.", { status: 404 });
  return new Response(fs.readFileSync(f), { headers: { "Content-Type": "application/vnd.microsoft.portable-executable", "Content-Disposition": 'attachment; filename="modplatform-companion.exe"', "Cache-Control": "no-store" } });
}
