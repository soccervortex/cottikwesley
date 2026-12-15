import { NextRequest } from "next/server";
import { body, fail, json, str, actor } from "@/lib/api";
import { allow, userFromReq, isStaff } from "@/lib/auth";
import { decideClaim, objectToClaim, verifyClaim } from "@/lib/claims";
/** POST {action: "verify"|"object"|"approve"|"reject", proof?, text?, note?}. verify and object need login, approve and reject need staff. */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const id = Number(params.id), b = await body(req), action = str(b.action, 20);
  if (!Number.isInteger(id)) return fail("bad id");
  if (action === "approve" || action === "reject") {
    const a = await actor(req); if (!a || !isStaff(a)) return fail("forbidden", 403);
    const e = await decideClaim(id, action === "approve", str(b.note, 500)); return e ? fail(e) : json({ ok: true });
  }
  const u = await userFromReq(req); if (!u) return fail("Log in first", 401);
  if (!allow("claimact:" + u.id, 30, 3600_000)) return fail("Too many requests", 429);
  if (action === "verify") return json(await verifyClaim(id, u.id, str(b.proof, 1000)));
  if (action === "object") { const e = await objectToClaim(id, u.id, str(b.text, 1000)); return e ? fail(e) : json({ ok: true }); }
  return fail("unknown action");
}
