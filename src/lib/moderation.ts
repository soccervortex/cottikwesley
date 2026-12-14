import net from "node:net";
/** ClamAV INSTREAM scan over TCP (CLAMAV_HOST[:port]). Without a host, falls back to an EICAR check. */
export async function scanBuffer(buf: Buffer): Promise<{ clean: boolean; result: string }> {
  const host = process.env.CLAMAV_HOST;
  if (!host) return buf.includes("EICAR-STANDARD-ANTIVIRUS-TEST-FILE") ? { clean: false, result: "EICAR (builtin)" } : { clean: true, result: "no clamav configured; builtin check passed" };
  const [h, p] = host.split(":");
  return new Promise((resolve) => {
    const s = net.connect(Number(p || 3310), h);
    let out = "";
    s.on("connect", () => { s.write("zINSTREAM\0"); const l = Buffer.alloc(4); l.writeUInt32BE(buf.length); s.write(l); s.write(buf); s.write(Buffer.alloc(4)); });
    s.on("data", (d) => (out += d));
    s.on("error", (e) => resolve({ clean: false, result: "scan error: " + e.message }));
    s.on("close", () => resolve({ clean: /OK/.test(out), result: out.replace(/\0/g, "").trim() }));
  });
}
