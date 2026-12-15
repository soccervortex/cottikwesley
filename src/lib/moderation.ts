import net from "node:net";
const EICAR = "EICAR-STANDARD-ANTIVIRUS-TEST-FILE";
const target = () => { const h = process.env.CLAMAV_HOST; if (!h) return null; const [host, port] = h.split(":"); return { host, port: Number(port || 3310) }; };

function clam(cmd: string, payload?: Buffer): Promise<string> {
  const t = target()!;
  return new Promise((resolve, reject) => {
    const s = net.connect(t.port, t.host); let out = "";
    s.setTimeout(60000, () => s.destroy(new Error("timeout")));
    s.on("connect", () => {
      s.write(cmd);
      if (payload) { for (let i = 0; i < payload.length; i += 65536) { const c = payload.subarray(i, i + 65536), l = Buffer.alloc(4); l.writeUInt32BE(c.length); s.write(l); s.write(c); } s.write(Buffer.alloc(4)); }
    });
    s.on("data", (d) => (out += d)); s.on("error", reject); s.on("close", () => resolve(out.replace(/\0/g, "").trim()));
  });
}
/** Is the scanner configured and answering? Used by the admin page. */
export async function scannerStatus(): Promise<{ mode: "off" | "up" | "down"; detail: string }> {
  if (!target()) return { mode: "off", detail: "CLAMAV_HOST is not set: uploads only get the built in check (EICAR test string). Set CLAMAV_HOST=host:3310 to enable ClamAV." };
  try { const r = await clam("zPING\0"); return r === "PONG" ? { mode: "up", detail: "ClamAV answers." } : { mode: "down", detail: "Unexpected answer: " + r }; }
  catch (e) { return { mode: "down", detail: "ClamAV is configured but unreachable: " + (e instanceof Error ? e.message : "error") }; }
}
/** Scan with ClamAV when configured. If ClamAV cannot be reached the upload is accepted with a visible note, unless CLAMAV_REQUIRED=1 (then it is refused). */
export async function scanBuffer(buf: Buffer): Promise<{ clean: boolean; result: string }> {
  if (buf.includes(EICAR)) return { clean: false, result: "EICAR test signature (builtin)" };
  if (!target()) return { clean: true, result: "not scanned by ClamAV (CLAMAV_HOST not set); builtin check passed" };
  try {
    const r = await clam("zINSTREAM\0", buf);
    if (/FOUND/.test(r)) return { clean: false, result: r };
    if (/OK$/.test(r)) return { clean: true, result: "clamav: OK" };
    throw new Error(r || "empty answer");
  } catch (e) {
    const msg = e instanceof Error ? e.message : "error";
    if (process.env.CLAMAV_REQUIRED === "1") return { clean: false, result: "ClamAV unreachable and CLAMAV_REQUIRED=1: " + msg };
    console.error("[scan] ClamAV unreachable, accepted with builtin check only:", msg);
    return { clean: true, result: "not scanned by ClamAV (unreachable: " + msg + "); builtin check passed" };
  }
}
