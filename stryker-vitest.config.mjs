/**
 * Vitest config pour Stryker — include TOUS les tests (pas de restriction).
 */
// @ts-nocheck

// 

import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.{ts,tsx}", "src/**/__tests__/**/*.test.{ts,tsx}"],
  },
});