import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // PostCSS propio y vacío: Tailwind v4 va por su plugin de Vite, y así no se
  // hereda ningún postcss.config de carpetas superiores.
  css: { postcss: {} },
  server: {
    host: "127.0.0.1",
    port: 5173,
    proxy: {
      "/v1": "http://127.0.0.1:8000",
      "/health": "http://127.0.0.1:8000",
    },
  },
  test: { environment: "jsdom" },
});
