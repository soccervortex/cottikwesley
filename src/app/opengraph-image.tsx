import { ImageResponse } from "next/og";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export default function Image() {
  return new ImageResponse(<div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "#08090b", color: "#f4f5f7" }}><div style={{ fontSize: 28, color: "#8b95ff" }}>ModPlatform</div><div style={{ fontSize: 76, fontWeight: 600, marginTop: 16, letterSpacing: -2 }}>Mods for the games you love</div><div style={{ fontSize: 30, color: "#8b92a0", marginTop: 24 }}>Scanned files. Fair creator payouts. Fast search.</div></div>, size);
}
