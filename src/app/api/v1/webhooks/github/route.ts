import { NextRequest } from "next/server";
import crypto from "node:crypto";
import { json } from "@/lib/api";
/** GitHub release/push sync: verifies X-Hub-Signature-256 and reports which action would be queued. */
export async function POST(req: NextRequest) {
  const raw = await req.text();
  const secret = process.env.GITHUB_WEBHOOK_SECRET;
  if (secret) {
    const sig = "sha256=" + crypto.createHmac("sha256", secret).update(raw).digest("hex");
    const got = req.headers.get("x-hub-signature-256") || "";
    if (got.length !== sig.length || !crypto.timingSafeEqual(Buffer.from(got), Buffer.from(sig))) return json({ error: "bad signature" }, 401);
  }
  const ev = req.headers.get("x-github-event");
  const body = JSON.parse(raw || "{}");
  if (ev === "release") return json({ queued: "version-import", repo: body.repository?.full_name, tag: body.release?.tag_name });
  return json({ ignored: ev });
}
