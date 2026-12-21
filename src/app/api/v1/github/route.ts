import { NextRequest } from "next/server";
import crypto from "node:crypto";
import { actor, body, fail, json, str } from "@/lib/api";
import { allow } from "@/lib/auth";
import { downloadAsset, inspectRepo } from "@/lib/github-release";
import { checkFile, cleanFileName, MAX_FILE } from "@/lib/filecheck";
import { scanBuffer } from "@/lib/moderation";
import { saveUploadRecord } from "@/lib/mods";
import { mailEnabled } from "@/lib/mail";
export const dynamic = "force-dynamic";
/** { repo } lists releases and the ownership status. { repo, assetId } imports that file as an upload draft. */
export async function POST(req: NextRequest) {
  const u = await actor(req); if (!u) return fail("Log in first", 401);
  if (mailEnabled() && !u.email_verified && u.role === "user") return fail("Confirm your email address first (see Settings).", 403);
  if (!allow("gh:" + u.id, 30, 3600_000)) return fail("Too many GitHub requests, try again later", 429);
  const b = await body(req);
  try {
    if (b.assetId === undefined) return json(await inspectRepo(str(b.repo, 200), u));
    const { fileName: raw, buf } = await downloadAsset(str(b.repo, 200), Number(b.assetId), u, MAX_FILE);
    const fileName = cleanFileName(raw);
    const bad = checkFile(fileName, buf); if (bad) return fail(bad, 422);
    const scan = await scanBuffer(buf);
    if (!scan.clean) return fail("Rejected by the malware scan: " + scan.result, 422);
    const id = crypto.randomUUID();
    const sha256 = await saveUploadRecord(id, u.id, fileName, buf, scan.result);
    return json({ id, fileName, size: buf.length, sha256 }, 201);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "GitHub import failed");
  }
}
