/**
 * Config Vitest canonique — utilisée par `npm test` et la CI.
 *
 * Couvre src/** ET tests/** (les fichiers de tests/ étaient historiquement
 * exclus par erreur de configuration — cf. PR S1).
 *
 * Exclusions documentées :
 * - tests/** nécessitant `tests/datasets/n1/index` : ce module de corpus N1
 *   n'a JAMAIS été commité dans le dépôt (présent uniquement en local chez
 *   l'auteur) — ces suites sont donc non exécutables en l'état. À réintégrer
 *   dès que le dataset est commité (décision remontée au porteur du projet).
 *   [D5] tests/unit/corpus-n1-validation.test.ts : supprimé — sa couverture
 *   générique (schéma Zod, unicité des IDs, distribution) est déjà assurée
 *   par src/lib/__tests__/corpus-schema.test.ts sur les corpus commités.
 * - src/lib/__tests__/perf-baseline.test.ts : générateur de baseline de
 *   performance (écrit docs/perf-baseline.json) et mesure mémoire dépendante
 *   de l'environnement — à lancer manuellement, pas en CI.
 */
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}", "tests/**/*.test.{ts,tsx}"],
    exclude: [
      "**/node_modules/**",
      "**/.git/**",
      // Corpus N1 non commité → 5 suites non exécutables (cf. en-tête)
      "tests/regression/n1-regression.test.ts",
      "tests/regression/reproducibility.test.ts",
      "tests/scientific/metric-validation.test.ts",
      "tests/scientific/reference-values.test.ts",
      "tests/unit/explainability.test.ts",
      // Générateur de baseline perf, non déterministe en CI (cf. en-tête)
      "src/lib/__tests__/perf-baseline.test.ts",
    ],
    setupFiles: ["./vitest.setup.ts"],
    alias: {
      "@": new URL("./src", import.meta.url).pathname,
    },
  },
});
