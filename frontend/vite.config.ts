import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  server: { host: true, proxy: { "/api": process.env.API ?? "http://localhost:3001" } },
  build: { chunkSizeWarningLimit: 1500 },
});
