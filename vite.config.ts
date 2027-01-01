import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// https://vitejs.dev/config/
export default defineConfig(() => ({
  server: {
    host: "::",
    port: 8080,
    headers: {
      "Cross-Origin-Opener-Policy": "same-origin",
      "Cross-Origin-Embedder-Policy": "require-corp",
    },
  },
  plugins: [
    react(),
    // Fix: serve wasm files from /public without vite's transform pipeline
    {
      name: "wasm-static",
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url?.startsWith("/wasm/") && (req.url.includes(".wasm") || req.url.includes(".mjs"))) {
            const filePath = resolve(__dirname, `public${req.url.split("?")[0]}`);
            try {
              const data = readFileSync(filePath);
              const ext = filePath.endsWith(".wasm") ? "application/wasm" : "application/javascript";
              res.setHeader("Content-Type", ext);
              res.setHeader("Cache-Control", "max-age=31536000");
              res.end(data);
              return;
            } catch {}
          }
          next();
        });
      },
    },
  ],
  resolve: {
    alias: {
      "@": import.meta.dirname + "/src",
    },
  },
  optimizeDeps: {
    exclude: ["onnxruntime-web"],
  },
  build: {
    target: "esnext",
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes("onnxruntime-web")) return "onnx";
        },
      },
    },
  },
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
  },
}));