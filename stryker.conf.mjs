/**
 * Stryker Mutation Testing — Configuration UnRobot
 *
 * Cible les modules d'analyse purs (pas de React, pas de DOM).
 * Les mutants sont tués par la suite de tests Vitest existante (229+ tests).
 *
 * Usage :
 *   npx stryker run
 *   npx stryker run --mutate "src/lib/modSentenceVariation.ts"
 *   npx stryker run --reporters html,clear-text
 */

/** @type {import('@stryker-mutator/api/core').StrykerOptions} */
const config = {
  // ── Fichiers à muter ──────────────────────────────────────────────
  mutate: [
    "src/lib/modSentenceVariation.ts",
    "src/lib/modLexicalRichness.ts",
    "src/lib/modRepetition.ts",
    "src/lib/modParagraphBalance.ts",
    "src/lib/modTransitionDensity.ts",
    "src/lib/modEntropy.ts",
    "src/lib/modCompressionRatio.ts",
    "src/lib/modZipf.ts",
    "src/lib/modPassiveVoice.ts",
    "src/lib/modPerfection.ts",
    "src/lib/modVoice.ts",
    "src/lib/modPerplexity.ts",
    "src/lib/modDepth.ts",
    "src/lib/modStructure.ts",
    "src/lib/modPersonalization.ts",
    "src/lib/modParaphrase.ts",
    "src/lib/modStyle.ts",
    "src/lib/utils.ts",
    "src/lib/patterns.ts",
    "src/lib/analysisRegistry.ts",
    "src/lib/textAnalysis.ts",
    "src/lib/humanizer.ts",
    "src/lib/humanizationDetector.ts",
    "src/lib/forensicsEngine.ts",
    "src/lib/plagiarism/minhash.ts",
    "src/lib/plagiarism/shingles.ts",
    "src/lib/plagiarism/engine.ts",
    "src/lib/knowledge/registry.ts",
    "src/lib/knowledge/metrics.ts",
    "src/lib/knowledge/types.ts",
    "src/lib/cleaner.ts",
    "src/lib/fixEngine.ts",
    "src/lib/diffEngine.ts",
    "src/lib/writerProfile.ts",
    "src/lib/extendedCorpus.ts",
    "src/lib/aiPhrases.ts",
    "src/lib/patternEngine.ts",
    "src/lib/plugins/engine.ts",
    "src/lib/plugins/builtin/sentiment.ts",
    "src/lib/plugins/builtin/readability.ts",
  ],

  // ── Test Runner ───────────────────────────────────────────────────
  testRunner: "vitest",
  vitest: {
    configFile: "vitest.config.mjs",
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

  // ── Rapports ──────────────────────────────────────────────────────
  reporters: ["html", "clear-text", "progress"],
  htmlReporter: {
    fileName: "reports/mutation/index.html",
  },
  clearTextReporter: {
    maxTestsToLog: 20,
  },

  // ── Performance ───────────────────────────────────────────────────
  concurrency: 4,
  timeoutMS: 20000,
  tempDirName: ".stryker-tmp",

  // ── Seuils de qualité ─────────────────────────────────────────────
  thresholds: {
    high: 80,
    low: 60,
    break: 50,
  },

  // ── Fichiers à exclure de la mutation (pas du sandbox) ────────────
  // Les tests ne sont pas mutés mais doivent être dans le sandbox
  // Utiliser des patterns de mutation spécifiques si nécessaire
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
  ],
};

export default config;