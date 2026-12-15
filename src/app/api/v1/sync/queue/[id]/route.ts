import { NextRequest } from "next/server";
import { body, fail, json, str } from "@/lib/api";
import { userFromReq } from "@/lib/auth";
import { ack, deviceFromReq, userAction } from "@/lib/sync";
export const dynamic = "force-dynamic";
/** Device token: {status: "done" | "failed", error?}. Session: {action: "cancel" | "retry"}. */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const id = Number(params.id); if (!Number.isInteger(id)) return fail("bad id");
  const b = await body(req), dev = await deviceFromReq(req);
  const r = dev ? await ack(dev, id, str(b.status, 10), str(b.error, 300)) : await (async () => { const u = await userFromReq(req); return u ? userAction(u.id, id, str(b.action, 10)) : { error: "Log in first", code: 401 }; })();
  return "error" in r ? fail(r.error!, r.code) : json(r);
}
