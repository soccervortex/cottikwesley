import type { Config } from "tailwindcss";
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: { extend: {
    colors: { bg: "#08090b", s1: "#0f1114", s2: "#14171b", s3: "#1a1e24", line: "#23272e", line2: "#323843", ink: "#f4f5f7", soft: "#c5cad3", muted: "#8b92a0", dim: "#5f6673", accent: "#6d78e0", accent2: "#8b95ff", dl: "#2fb457", dl2: "#3cc965" },
    fontFamily: { sans: ["var(--font-sans)", "system-ui", "sans-serif"] },
    borderRadius: { md: "6px", lg: "10px", xl: "16px" },
  } },
  plugins: [],
} satisfies Config;
