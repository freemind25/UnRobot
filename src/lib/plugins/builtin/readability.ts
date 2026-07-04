/**
 * UnRobot Plugin — Readability Score (exemple builtin)
 *
 * Calcule les indices de lisibilité Flesch (FR & EN) et Gunning Fog.
 * Les textes IA ont tendance à avoir une lisibilité très homogène.
 */

import type { Plugin, PluginAPI, PluginAnalysisModule } from "../types";

// ── Flesch Reading Ease ──────────────────────────────────────────────

function countSyllables(word: string): number {
  word = word.toLowerCase().replace(/[^a-zàâäéèêëïîôùûüÿçœæ]/g, "");
  if (word.length <= 3) return 1;
  word = word.replace(/(?:[^laeiouyàâäéèêëïîôùûüÿçœæ]+)e$/, "$1");
  word = word.replace(/^y/, "");
  const vowelGroups = word.match(/[aeiouyàâäéèêëïîôùûüÿçœæ]+/gi);
  return Math.max(1, vowelGroups?.length ?? 1);
}

function fleschReadingEase(text: string): number {
  const sentences = text.split(/[.!?]+/).filter(Boolean);
  const words = text.split(/\W+/).filter(Boolean);
  if (words.length === 0 || sentences.length === 0) return 0;

  const totalSyllables = words.reduce((sum, w) => sum + countSyllables(w), 0);
  const asl = words.length / sentences.length; // Average Sentence Length
  const asw = totalSyllables / words.length; // Average Syllables per Word

  // Formule Flesch adaptée (FR)
  return Math.round(206.835 - 1.015 * asl - 84.6 * asw);
}

function gunningFogIndex(text: string): number {
  const sentences = text.split(/[.!?]+/).filter(Boolean);
  const words = text.split(/\W+/).filter(Boolean);
  if (words.length === 0 || sentences.length === 0) return 0;

  // Compter les mots "complexes" (> 2 syllabes, hors noms propres)
  const complexWords = words.filter((w) => countSyllables(w) >= 3 && w[0] === w[0].toLowerCase());

  const asl = words.length / sentences.length;
  const complexRatio = (complexWords.length / words.length) * 100;
  return Math.round((asl + complexRatio) * 0.4);
}

// ── Plugin ───────────────────────────────────────────────────────────

const readabilityPlugin: Plugin = {
  manifest: {
    id: "unrobot.readability",
    name: "Readability Score",
    version: "1.0.0",
    description: "Indices de lisibilité Flesch et Gunning Fog. Détecte l'homogénéité typique des LLMs.",
    author: "UnRobot Core",
    license: "MIT",
    minAppVersion: "0.1.0",
    tags: ["analysis", "readability", "builtin"],
  },

  activate(api: PluginAPI) {
    api.logger.info("Activation du plugin Readability Score...");

    const readabilityModule: PluginAnalysisModule = {
      id: "readability-score",
      label: "Indice de lisibilité",
      weight: 0.03,
      description: "Score Flesch Reading Ease et Gunning Fog Index.",
      execute(text: string) {
        const flesch = fleschReadingEase(text);
        const fog = gunningFogIndex(text);

        // Les textes IA ont souvent un Flesch très moyen (40-60)
        // et un Fog très régulier (8-12)
        const fleschAIPattern = flesch >= 35 && flesch <= 65 ? 20 : 0;
        const fogAIPattern = fog >= 7 && fog <= 12 ? 20 : 0;
        const score = Math.min(100, fleschAIPattern + fogAIPattern);

        return {
          score,
          data: {
            fleschScore: flesch,
            gunningFog: fog,
            assessment: flesch >= 60 ? "facile" : flesch >= 40 ? "moyen" : "difficile",
          },
        };
      },
    };

    api.registerAnalysisModule(readabilityModule);
    api.logger.info("Plugin Readability Score activé");
  },
};

export default readabilityPlugin;
export { fleschReadingEase, gunningFogIndex, countSyllables };