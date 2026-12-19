import { NextRequest } from "next/server";
import { actor, body, fail, json, str } from "@/lib/api";
import { modBySlug, versionsOf } from "@/lib/queries";
import { addVersion } from "@/lib/mods";
import { scansOfMod } from "@/lib/scan";
export const dynamic = "force-dynamic";
export async function GET(_: NextRequest, { params }: { params: { slug: string } }) {
  const m = await modBySlug(params.slug); if (!m || m.status !== "approved") return fail("not found", 404);
  const versions = await versionsOf(m.id), scans = await scansOfMod(m.id);
  return json({ versions: versions.map((v) => ({ security: ((s) => s ? { status: s.status, level: s.level, virusTotal: s.vt_state, engines: s.vt_engines } : null)(scans.find((x) => x.version_id === v.id)), version: v.version, channel: v.channel, fileName: v.file_name, size: v.size, sha256: v.sha256 || null, directFile: !!v.file_path, downloadUrl: `/api/v1/download?slug=${encodeURIComponent(m.slug)}&version=${encodeURIComponent(v.version)}` })) });
}
export async function POST(req: NextRequest, { params }: { params: { slug: string } }) {
  const u = await actor(req); if (!u) return fail("Log in first", 401);
  const m = await modBySlug(params.slug); if (!m) return fail("not found", 404);
  const b = await body(req);
  const r = await addVersion(m.id, u.id, { version: str(b.version, 32), channel: str(b.channel, 10), gameVersions: Array.isArray(b.gameVersions) ? b.gameVersions.map(String) : [], loaders: Array.isArray(b.loaders) ? b.loaders.map(String) : [], changelog: str(b.changelog, 5000), uploadId: str(b.uploadId, 80), dependencies: Array.isArray(b.dependencies) ? b.dependencies.slice(0, 30).map((x: any) => ({ slug: str(x?.slug, 80), kind: str(x?.kind, 12), range: str(x?.range, 60) })) : [] }, u.role !== "user");
  return "error" in r ? fail(r.error) : json(r, 201);
}
