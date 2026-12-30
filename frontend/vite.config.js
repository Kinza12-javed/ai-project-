// Vite settings: React, Tailwind, and a proxy that forwards API calls to the backend.
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const backend = process.env.VERIDOC_BACKEND ?? "http://127.0.0.1:8000"; // the browser tests use another port

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, proxy: { "/health": backend, "/api": backend } },
});
