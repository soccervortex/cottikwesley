import { NextRequest } from "next/server";
import { json } from "@/lib/api";
import { userFromReq } from "@/lib/auth";
export function GET(req: NextRequest) {
  const u = userFromReq(req);
  return u ? json({ user: { id: u.id, username: u.username, role: u.role, plan: u.plan } }) : json({ user: null });
}
