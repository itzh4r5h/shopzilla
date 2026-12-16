import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// The API lives at /api/v1 on the same origin (api-guide §1). In dev, Vite
// forwards /api to the backend, keeping the browser's Origin header, so the
// CSRF check and the SameSite=Lax cookie both work. In production nginx does
// the same forwarding, so this address is used by the dev server only.
const DEV_BACKEND_URL = "http://localhost:4000";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      "/api": { target: DEV_BACKEND_URL, changeOrigin: false },
      // built by the backend from the database (robots.txt points here)
      "/sitemap.xml": { target: DEV_BACKEND_URL, changeOrigin: false },
    },
  },
});
