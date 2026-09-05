import { defineConfig } from "vitest/config";
import { resolve } from "path";

export default defineConfig({
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    include: [
      "src/**/*.test.{ts,tsx}",
      "tests/**/*.test.{ts,tsx}",
    ],
    // Exclure les benchmarks des runs de tests classiques
    exclude: ["**/*.bench.ts", "**/node_modules/**"],
    // Les tests property-based (fast-check) nécessitent plus de temps
    testTimeout: 120000,
  },
  resolve: {
    alias: {
      "@": resolve(__dirname, "src"),
    },
  },
});