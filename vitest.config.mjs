/**
 * Config Vitest canonique — utilisée par `npm test` et la CI.
 *
 * Couvre src/** ET tests/** (les fichiers de tests/ étaient historiquement
 * exclus par erreur de configuration — cf. PR S1).
 *
 * Corpus N1 : `tests/datasets/n1/index.ts` lit le corpus depuis la variable
 * d'environnement `N1_CORPUS_PATH` (le corpus n'a jamais été commité). Les 5
 * suites N1 sont incluses et se déclarent `skip` d'elles-mêmes quand la
 * variable est absente — pas de faux vert, pas de données inventées. Pour les
 * exécuter : `N1_CORPUS_PATH=/chemin/vers/corpus npm test`.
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
      // Générateur de baseline perf, non déterministe en CI (cf. en-tête)
      "src/lib/__tests__/perf-baseline.test.ts",
    ],
    setupFiles: ["./vitest.setup.ts"],
    alias: {
      "@": new URL("./src", import.meta.url).pathname,
    },
    /**
     * Couverture (`npm run test:coverage`, `npx vitest run --coverage`).
     *
     * `include` est indispensable depuis Vitest 4 (`coverage.all` a disparu) :
     * sans lui seuls les fichiers importés par un test sont mesurés, donc les
     * modules sans test disparaîtraient du rapport au lieu de peser à 0 %.
     *
     * Ratchet : les seuils sont les pourcentages mesurés (arrondis à l'entier
     * inférieur). Toute baisse fait échouer le run ; toute amélioration est
     * relevée automatiquement dans ce fichier par `autoUpdate`.
     */
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.{ts,tsx}", "src/**/__tests__/**", "src/**/*.d.ts", "src/main.tsx"],
      reporter: ["text", "json-summary", "html"],
      thresholds: {
        // Valeurs volontairement basses: `autoUpdate` les relève au run complet.
        autoUpdate: (threshold) => Math.floor(threshold),
        statements: 72,
        branches: 62,
        functions: 65,
        lines: 73,
      },
    },
  },
});
