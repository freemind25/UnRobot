/**
 * Stryker Mutation Testing — Configuration PLI-only (Capstone Final)
 *
 * Cible exclusivement les livrables du lot PLI :
 * - PLI-01: multiAuthor.ts (fingerprint 8D, clustering FR+EN)
 * - PLI-03: adaptiveHumanizer.ts (9 stratégies FR+EN)
 *
 * PLI-02 (ForensicMapPanel) est un composant React inline dans .tsx,
 * exclu de la mutation. Les tests PLI-02 valident le data shape.
 *
 * Usage :
 *   npx stryker run stryker-pli.conf.mjs
 */
// @ts-nocheck

// 


/** @type {import('@stryker-mutator/api/core').StrykerOptions} */
const config = {
  // ── Fichiers à muter : PLI uniquement ───────────────────────────
  mutate: [
    "src/lib/multiAuthor.ts",
    "src/lib/adaptiveHumanizer.ts",
  ],

  // ── Test Runner ───────────────────────────────────────────────────
  testRunner: "vitest",
  vitest: {
    configFile: "stryker-vitest.config.mjs",
    related: false,
  },

  // ── Mutateurs activés ─────────────────────────────────────────────
  mutator: {
    excludedMutations: [
      "StringLiteral",
      "ConsoleMethod",
    ],
  },

  // ── Couverture temporelle ─────────────────────────────────────────
  coverageAnalysis: "perTest",

  // ── No TypeScript checker (plugin not installed) ──
  reporters: ["html", "clear-text", "json"],
  htmlReporter: {
    fileName: "reports/stryker-capstone/index.html",
  },
  jsonReporter: {
    fileName: "reports/stryker-capstone/mutation-report.json",
  },
  clearTextReporter: {
    maxTestsToLog: 20,
  },

  // ── Performance ───────────────────────────────────────────────────
  concurrency: 4,
  timeoutMS: 15000,
  tempDirName: ".stryker-tmp-pli",

  // ── Seuils de qualité PLI ─────────────────────────────────────────
  thresholds: {
    high: 80,
    low: 60,
    break: 50,
  },

  // ── Fichiers à exclure du sandbox ─────────────────────────────────
  ignorePatterns: [
    "src/**/*.bench.ts",
    "src/**/__tests__/svp/**",
    "src/**/*.tsx",
    "src/cli/**",
    "src/api/**",
    "src/workers/**",
    "src-tauri/**",
    "vscode-extension/**",
    "skills/**",
    "UnRobot/**",
    "UnRobot-analysis/**",
    "public/**",
    "scripts/**",
    "docs/**",
    "download/**",
    "upload/**",
    "reports/**",
  ],

  // ── Disable warnings for non-source files ─────────────────────────
  warnings: {
    preprocessorErrors: false,
  },
};

export default config;