import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const envDir = fileURLToPath(new URL(".", import.meta.url));
  const env = loadEnv(mode, envDir, "VITE_");

  return {
    envDir,
    plugins: [react()],
    server: {
      proxy: {
        "/api": {
          target: env.VITE_ATLAS_API_TARGET || "http://localhost:8000",
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api/, ""),
        },
        "/stream-demo": {
          target: env.VITE_STREAM_API_TARGET || "http://localhost:8001",
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/stream-demo/, ""),
        },
      },
    },
    test: {
      environment: "jsdom",
      include: ["src/**/*.{test,spec}.{ts,tsx}"],
    },
  };
});
