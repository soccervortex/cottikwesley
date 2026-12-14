import type { Config } from "tailwindcss";
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: { extend: { colors: { bg: "#171a21", panel: "#1b2838", panel2: "#2a475e", accent: "#66c0f4", brand: "#1a9fff", good: "#5ba32b" } } },
  plugins: [],
} satisfies Config;
