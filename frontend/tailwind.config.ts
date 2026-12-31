import type { Config } from "tailwindcss";

export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Manrope", "IBM Plex Sans Arabic", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "Fira Code", "monospace"],
      },
      colors: {
        bg: "#090C12",
        surface: "#111622",
        border: "#1F293B",
        accent: "#38BDF8",
        profit: "#34D399",
        loss: "#F43F5E",
      },
    },
  },
  plugins: [],
} satisfies Config;
