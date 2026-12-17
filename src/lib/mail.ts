import { SITE_URL } from "@/lib/site";
import net from "node:net";
import tls from "node:tls";

/** Outgoing mail. RESEND_API_KEY (Resend HTTP API) or SMTP_HOST (plain SMTP, implicit TLS on 465 or STARTTLS). MAIL_FROM is the sender.
 *  Without either, nothing is sent and the message (including links) is written to the server log. */
export const mailEnabled = () => !!(process.env.RESEND_API_KEY || process.env.SMTP_HOST);
export const siteUrl = () => SITE_URL;
// Resend answers 422 for a from address that is not "email@domain" or "Name <email@domain>",
// or whose domain is not verified. Normalise MAIL_FROM; without it use Resend's test sender
// (which can only deliver to the Resend account owner's own address).
const TEST_FROM = "ModPlatform <onboarding@resend.dev>";
export const from = () => {
  const raw = (process.env.MAIL_FROM || "").trim().replace(/^["']|["']$/g, "");
  if (!raw) return TEST_FROM;
  const m = /^(.*?)<\s*([^<>\s@]+@[^<>\s@]+\.[^<>\s@]+)\s*>$/.exec(raw);
  if (m) return `${m[1].trim().replace(/["<>]/g, "") || "ModPlatform"} <${m[2]}>`;
  if (/^[^<>\s@]+@[^<>\s@]+\.[^<>\s@]+$/.test(raw)) return `ModPlatform <${raw}>`;
  console.error("[mail] MAIL_FROM is not a valid address, using the Resend test sender:", raw);
  return TEST_FROM;
};
const clean = (s: string) => s.replace(/[\r\n]+/g, " ");

export async function sendMail(to: string, subject: string, text: string): Promise<boolean> {
  try {
    if (process.env.RESEND_API_KEY) {
      const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ from: from(), to: [to], subject, text }), signal: AbortSignal.timeout(15000) });
      if (!r.ok) { const detail = (await r.text().catch(() => "")).slice(0, 500); throw new Error(`Resend ${r.status} (from: ${from()}): ${detail}`); }
      return true;
    }
    if (process.env.SMTP_HOST) { await smtp(to, subject, text); return true; }
  } catch (e) { console.error("[mail] send failed:", e instanceof Error ? e.message : e); return false; }
  console.log(`[mail] No mail provider configured (set RESEND_API_KEY or SMTP_HOST). Message for ${to}\n  Subject: ${subject}\n  ${text.split("\n").join("\n  ")}`);
  return false;
}

async function smtp(to: string, subject: string, text: string): Promise<void> {
  const host = process.env.SMTP_HOST!, port = Number(process.env.SMTP_PORT || 587);
  const fromAddr = /<([^>]+)>/.exec(from())?.[1] || from();
  const body = [`From: ${clean(from())}`, `To: ${clean(to)}`, `Subject: ${clean(subject)}`, "MIME-Version: 1.0", "Content-Type: text/plain; charset=utf-8", "", text.replace(/\r?\n/g, "\r\n").replace(/^\./gm, "..")].join("\r\n");
  let sock: net.Socket = port === 465 ? tls.connect(port, host, { servername: host }) : net.connect(port, host);
  const timer = setTimeout(() => sock.destroy(new Error("SMTP timeout")), 20000);
  let buf = "", wake: (() => void) | null = null, err: Error | null = null;
  const attach = () => { sock.on("data", (d) => { buf += d.toString(); wake?.(); }); sock.on("error", (e) => { err = e; wake?.(); }); };
  attach();
  const reply = async () => {
    for (;;) {
      if (err) throw err;
      const lines = buf.split("\r\n"), end = lines.findIndex((l) => /^\d{3} /.test(l));
      if (end >= 0) { buf = lines.slice(end + 1).join("\r\n"); const code = Number(lines[end].slice(0, 3)); if (code >= 400) throw new Error(`SMTP ${lines[end]}`); return lines.slice(0, end + 1).join("\n"); }
      await new Promise<void>((r) => (wake = r));
    }
  };
  const cmd = async (c: string) => { sock.write(c + "\r\n"); return reply(); };
  try {
    await reply();
    const ehlo = await cmd("EHLO modplatform");
    if (port !== 465 && /STARTTLS/i.test(ehlo)) {
      await cmd("STARTTLS");
      sock.removeAllListeners("data"); sock.removeAllListeners("error");
      sock = tls.connect({ socket: sock, servername: host }); attach(); buf = "";
      await new Promise<void>((r, j) => { sock.once("secureConnect", () => r()); sock.once("error", j); });
      await cmd("EHLO modplatform");
    }
    if (process.env.SMTP_USER) await cmd(`AUTH PLAIN ${Buffer.from(`\0${process.env.SMTP_USER}\0${process.env.SMTP_PASS || ""}`).toString("base64")}`);
    await cmd(`MAIL FROM:<${fromAddr}>`); await cmd(`RCPT TO:<${clean(to)}>`); await cmd("DATA");
    await cmd(body + "\r\n."); await cmd("QUIT").catch(() => {});
  } finally { clearTimeout(timer); sock.destroy(); }
}
