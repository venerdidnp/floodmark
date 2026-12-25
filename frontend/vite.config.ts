import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  // Ditulis sebagai objek supaya Host aslinya diteruskan. Tanpa itu, AI bawaan menolak HP yang membuka lewat alamat Network.
  server: { host: true, proxy: { "/api": { target: process.env.API ?? "http://localhost:3001" } } },
  build: { chunkSizeWarningLimit: 1500 },
});
