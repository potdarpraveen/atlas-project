import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const envDir = fileURLToPath(new URL("../../", import.meta.url));
  const env = loadEnv(mode, envDir, "VITE_");

  return {
    envDir,
    plugins: [react(), tailwindcss()],
    server: {
      proxy: {
        "/day9-api": {
          target: env.VITE_DAY9_API_TARGET || "http://localhost:8002",
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/day9-api/, ""),
        },
      },
    },
    test: {
      environment: "jsdom",
      setupFiles: ["./test/setup.ts"],
    },
  };
});
