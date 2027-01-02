/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

/** AI 앱이 붙는 주소(기획 I-110)를 API 서버로 잇는다. 배포한 곳에서는 vercel.json의 rewrites가 한다 */
function aiProxy(mode: string) {
  const target = loadEnv(mode, __dirname, "VITE_PUBLIC_").VITE_PUBLIC_API_DOMAIN;
  const to = (path: string) => ({ target, rewrite: () => `/v1/ai/seller/${path}` });
  return {
    "/mcp": to("mcp"),
    "/.well-known/oauth-protected-resource": to("oauth/resource-metadata"),
    "/.well-known/oauth-authorization-server": to("oauth/server-metadata"),
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  define: {
    /** GitHub Actions 빌드 커밋 SHA를 클라이언트에 주입합니다. */
    "import.meta.env.VITE_PUBLIC_GITHUB_SHA": JSON.stringify(process.env.GITHUB_SHA ?? ""),
  },
  resolve: {
    alias: {
      "@/apps/web-seller": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 3002,
    host: true,
    proxy: aiProxy(mode),
  },
  build: {
    outDir: "dist",
    sourcemap: process.env.NODE_ENV !== "production",
    target: "es2020",
    rollupOptions: {
      output: {
        manualChunks: {
          "vendor-react": ["react", "react-dom", "react-router-dom"],
          "vendor-query": ["@tanstack/react-query"],
          "vendor-editor": ["react-quill"],
        },
      },
    },
  },
}));
