import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 3500,
    strictPort: true,
    proxy: {
      "/api": "http://localhost:3501",
      "/health": "http://localhost:3501",
      "/mcp": "http://localhost:3501",
    },
  },
});
