import type { Config } from "tailwindcss";
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: { extend: {
    colors: { bg: "#0b0d10", panel: "#13161b", panel2: "#1a1e25", line: "#252a33", accent: "#c8f24a", ink: "#0b0d10", muted: "#9aa3b2" },
    fontFamily: { sans: ["var(--font-sans)", "system-ui", "sans-serif"], display: ["var(--font-display)", "system-ui", "sans-serif"] },
    boxShadow: { soft: "0 10px 30px -12px rgba(0,0,0,.7)", glow: "0 8px 30px -8px rgba(200,242,74,.45)" },
  } },
  plugins: [],
} satisfies Config;
