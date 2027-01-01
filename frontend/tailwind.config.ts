import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "IBM Plex Sans",
          "IBM Plex Sans Arabic",
          "system-ui",
          "-apple-system",
          "sans-serif",
        ],
        arabic: ["IBM Plex Sans Arabic", "IBM Plex Sans", "system-ui", "sans-serif"],
        mono: ["IBM Plex Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        q: {
          canvas: "#EAF4FF",
          surface: "#F4F9FF",
          subtle: "#DCECFD",
          hover: "#D0E6FC",
          powder: "#B8D9F8",
          slate: "#CDDCE8",
          azure: "#2584F5",
          azureDeep: "#1663C7",
          obsidian: "#0B0F14",
          obsidianSurface: "#131A23",
          obsidianBorder: "#233040",
          ink: "#0B0F14",
          inkSecondary: "#475569",
          inkMuted: "#64748B",
          positive: "#0E8F63",
          positiveBg: "#D6F5E9",
          negative: "#CF3434",
          negativeBg: "#FCE2E2",
          warning: "#C27803",
          warningBg: "#FEF1D6",
        },
        // Remapped semantic aliases so zero legacy dark hex leaks
        bg: "#EAF4FF",
        surface: "#F4F9FF",
        border: "#CDDCE8",
        accent: "#2584F5",
        profit: "#0E8F63",
        loss: "#CF3434",
      },
      borderRadius: {
        card: "18px",
        inner: "12px",
      },
      boxShadow: {
        "q-card":
          "0 10px 30px -14px rgba(11, 15, 20, 0.07), 0 1px 2px rgba(11, 15, 20, 0.03)",
        "q-obsidian": "0 18px 40px -16px rgba(11, 15, 20, 0.35)",
        "q-pill": "0 4px 16px -6px rgba(11, 15, 20, 0.08)",
      },
    },
  },
  plugins: [],
} satisfies Config;
