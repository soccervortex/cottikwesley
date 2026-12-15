import type { Config } from "tailwindcss";
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: { extend: {
    colors: { bg: "#090a0f", panel: "#10121a", panel2: "#161924", line: "#232736", accent: "#7c5cff", ink: "#ffffff", muted: "#8b93a7" },
    fontFamily: { sans: ["var(--font-sans)", "system-ui", "sans-serif"], display: ["var(--font-display)", "system-ui", "sans-serif"] },
    boxShadow: { soft: "0 10px 30px -12px rgba(0,0,0,.7)", glow: "0 8px 40px -6px rgba(124,92,255,.65)" },
  } },
  plugins: [],
} satisfies Config;
