import { NextRequest } from "next/server";
import { json } from "@/lib/api";
import { clearCookie, destroySession } from "@/lib/auth";
export async function POST(req: NextRequest) {
  await destroySession(req.cookies.get("mp_session")?.value);
  const res = json({ ok: true });
  res.cookies.set(clearCookie());
  return res;
}
