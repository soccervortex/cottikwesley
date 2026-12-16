import fs from "node:fs";
import path from "node:path";
export const dynamic = "force-dynamic";
const PLATFORMS = {
  windows: { filename: "modplatform-companion.exe", envVar: "MODPLATFORM_COMPANION_BINARY", contentType: "application/vnd.microsoft.portable-executable" },
  linux: { filename: "modplatform-companion-linux-x64", envVar: "MODPLATFORM_COMPANION_LINUX_BINARY", contentType: "application/octet-stream" },
  deb: { filename: "modplatform-companion-linux-x64.deb", envVar: "MODPLATFORM_COMPANION_DEB_BINARY", contentType: "application/vnd.debian.binary-package" },
} as const;
export function GET(req: Request) {
  const requested = new URL(req.url).searchParams.get("platform");
  const platform = requested === "linux" ? "linux" : requested === "deb" ? "deb" : "windows";
  const { filename, envVar, contentType } = PLATFORMS[platform];
  const candidates = [
    process.env[envVar],
    path.join(process.cwd(), "public", "downloads", filename),
    path.join(process.cwd(), "companion-rs", "dist", filename),
  ].filter(Boolean) as string[];
  const f = candidates.find((candidate) => fs.existsSync(candidate));
  if (!f) return new Response("Companion release is not installed on this deployment. Build companion-rs first.", { status: 404 });
  return new Response(fs.readFileSync(f), { headers: { "Content-Type": contentType, "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "no-store" } });
}
