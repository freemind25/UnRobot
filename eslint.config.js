import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "public", "vscode-extension", "stryker-setup-*.js", "scripts", "benchmarks", "upload", "download", "coverage", "playwright-report", "reports", ".venv-odl"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      "@typescript-eslint/no-unused-vars": "off",
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/ban-ts-comment": "off",
      "@typescript-eslint/no-require-imports": "off",
      "@typescript-eslint/no-this-alias": "off",
      "no-misleading-character-class": "off",
      "no-irregular-whitespace": "off",
      "no-var": "off",
      "no-empty": "off",
      "no-useless-escape": "off",
    },
  },
  {
    // Les hooks et les contextes exposent des valeurs memoisees dont la liste de
    // dependances est ecrite a la main : un champ oublie y fige une valeur perimee
    // sans erreur de compilation, donc l'avertissement devient bloquant ici.
    files: ["src/hooks/**/*.{ts,tsx}", "src/contexts/**/*.{ts,tsx}"],
    rules: {
      "react-hooks/exhaustive-deps": "error",
    },
  },
);