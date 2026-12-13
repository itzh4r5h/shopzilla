import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// The API lives at /api/v1 on the same origin (api-guide §1). In dev, Vite
// forwards /api to the backend, keeping the browser's Origin header, so the
// CSRF check and the SameSite=Lax cookie both work.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  return {
    plugins: [react(), tailwindcss()],
    server: {
      proxy: {
        "/api": { target: env.VITE_BACKEND_URL || "http://localhost:4000", changeOrigin: false },
      },
    },
  };
});
