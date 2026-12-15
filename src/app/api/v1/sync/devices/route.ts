import { NextRequest } from "next/server";
import { body, fail, json, str } from "@/lib/api";
import { allow, userFromReq } from "@/lib/auth";
import { createDevice, listDevices, revokeDevice } from "@/lib/sync";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const u = await userFromReq(req); if (!u) return fail("Log in first", 401);
  return json({ devices: await listDevices(u.id) });
}
/** POST {name, kind?} registers a device. The token is shown once; only its hash is stored. */
export async function POST(req: NextRequest) {
  const u = await userFromReq(req); if (!u) return fail("Log in first", 401);
  if (!allow("dev:" + u.id, 10, 3600_000)) return fail("Slow down a little", 429);
  const b = await body(req), name = str(b.name, 40);
  if (name.length < 2) return fail("Give the device a name (2 to 40 characters)");
  const r = await createDevice(u.id, name, str(b.kind, 10));
  return "error" in r ? fail(r.error, 400) : json(r, 201);
}
/** DELETE ?id= revokes a device token. */
export async function DELETE(req: NextRequest) {
  const u = await userFromReq(req); if (!u) return fail("Log in first", 401);
  const id = Number(req.nextUrl.searchParams.get("id"));
  return Number.isInteger(id) && (await revokeDevice(u.id, id)) ? json({ ok: true }) : fail("not found", 404);
}
