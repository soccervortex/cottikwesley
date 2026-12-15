import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { actor, body, fail, json, str } from "@/lib/api";
import { allow, clientIp } from "@/lib/auth";
import { validEmail } from "@/lib/accounts";
import { sendMail } from "@/lib/mail";
/** Public copyright / takedown / abuse contact form. Stored for the admin page and mailed to CONTACT_EMAIL when mail is configured. */
export async function POST(req: NextRequest) {
  if (!allow("td:" + clientIp(req), 5, 3600_000)) return fail("Too many requests, try again later", 429);
  const b = await body(req);
  const name = str(b.name, 120), email = str(b.email, 120).toLowerCase(), url = str(b.url, 400), details = str(b.details, 5000);
  const kind = ["copyright", "other"].includes(str(b.kind, 20)) ? str(b.kind, 20) : "copyright";
  if (b.website) return json({ ok: true });
  if (name.length < 2) return fail("Enter your name");
  if (!validEmail(email)) return fail("Enter a valid email so we can reach you");
  if (!/^https?:\/\//i.test(url)) return fail("Enter the full address (https://...) of the page you are reporting");
  if (details.length < 20) return fail("Describe the work and why you object (at least 20 characters)");
  if (kind === "copyright" && !(b.goodFaith === true && b.accurate === true)) return fail("Please confirm both statements");
  const id = Number((await db().prepare("INSERT INTO takedowns(name,email,kind,url,details) VALUES(?,?,?,?,?)").run(name, email, kind, url, details)).lastInsertRowid);
  if (process.env.CONTACT_EMAIL) void sendMail(process.env.CONTACT_EMAIL, `Takedown request #${id}`, `From: ${name} <${email}>\nType: ${kind}\nURL: ${url}\n\n${details}`);
  return json({ ok: true, id }, 201);
}
export async function PATCH(req: NextRequest) {
  const u = await actor(req); if (!u || u.role === "user") return fail("forbidden", 403);
  const b = await body(req);
  await db().prepare("UPDATE takedowns SET status='handled' WHERE id=?").run(Number(b.id));
  return json({ ok: true });
}
