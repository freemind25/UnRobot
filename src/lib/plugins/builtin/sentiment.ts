/**
 * UnRobot Plugin — Sentiment Analyzer (exemple builtin)
 *
 * Module d'analyse "sentiment" qui ajoute un score de positivité/négativité
 * au pipeline d'analyse. Démonstration du système de plugins.
 */

import type { Plugin, PluginAPI, PluginAnalysisModule } from "../types";

const POSITIVE_FR = new Set([
  "bon", "bonne", "beau", "belle", "excellent", "super", "génial", "merveilleux",
  "formidable", "brillant", "élégant", "agréable", "plaisant", "satisfaisant",
  "efficace", "innovant", "créatif", "passionnant", "inspirant", "remarquable",
]);

const NEGATIVE_FR = new Set([
  "mauvais", "mauvaise", "terrible", "horrible", "affreux", "nul", "médiocre",
  "décevant", "frustrant", "insatisfaisant", "ennuyeux", "banal", "gênant",
  "inquiétant", "dangereux", "toxique", "faux", "erroné", "inutile",
]);

const POSITIVE_EN = new Set([
  "good", "great", "excellent", "amazing", "wonderful", "brilliant", "beautiful",
  "creative", "innovative", "efficient", "remarkable", "outstanding", "fantastic",
  "inspiring", "delightful", "superb", "perfect", "positive", "helpful", "valuable",
]);

const NEGATIVE_EN = new Set([
  "bad", "terrible", "horrible", "awful", "poor", "mediocre", "boring", "useless",
  "frustrating", "disappointing", "toxic", "dangerous", "wasteful", "wrong",
  "failure", "inadequate", "inferior", "flawed", "problematic", "annoying",
]);

function analyzeSentiment(text: string): { polarity: number; positiveCount: number; negativeCount: number; neutralRatio: number } {
  const words = text.toLowerCase().split(/\W+/).filter(Boolean);
  let positiveCount = 0;
  let negativeCount = 0;

  for (const word of words) {
    if (POSITIVE_FR.has(word) || POSITIVE_EN.has(word)) positiveCount++;
    else if (NEGATIVE_FR.has(word) || NEGATIVE_EN.has(word)) negativeCount++;
  }

  const total = Math.max(1, positiveCount + negativeCount);
  const polarity = ((positiveCount - negativeCount) / total) * 100;
  const neutralRatio = 1 - total / Math.max(1, words.length);

  return {
    polarity: Math.round(polarity),
    positiveCount,
    negativeCount,
    neutralRatio: Math.round(neutralRatio * 100) / 100,
  };
}

const sentimentPlugin: Plugin = {
  manifest: {
    id: "unrobot.sentiment",
    name: "Sentiment Analyzer",
    version: "1.0.0",
    description: "Ajoute un module d'analyse de sentiment (positivité/négativité) au pipeline.",
    author: "UnRobot Core",
    license: "MIT",
    minAppVersion: "0.1.0",
    tags: ["analysis", "sentiment", "builtin"],
  },

  activate(api: PluginAPI) {
    api.logger.info("Activation du plugin Sentiment Analyzer...");

    const sentimentModule: PluginAnalysisModule = {
      id: "sentiment-polarity",
      label: "Polarité de sentiment",
      weight: 0.02,
      description: "Mesure la polarité émotionnelle du texte (positif vs négatif).",
      execute(text: string) {
        const sentiment = analyzeSentiment(text);
        const neutralPenalty = sentiment.neutralRatio > 0.9 ? 30 : 0;
        const uniformPolarityPenalty = Math.abs(sentiment.polarity) < 10 ? 25 : 0;
        const score = Math.max(0, Math.min(100, neutralPenalty + uniformPolarityPenalty));

        return {
          score,
          data: {
            polarity: sentiment.polarity,
            positiveWords: sentiment.positiveCount,
            negativeWords: sentiment.negativeCount,
            neutralRatio: sentiment.neutralRatio,
          },
        };
      },
    };

    api.registerAnalysisModule(sentimentModule);

    api.on("afterAnalysis", (ctx) => {
      if (ctx.result) {
        const sentiment = analyzeSentiment(ctx.text);
        (ctx.result as Record<string, unknown>)._pluginSentiment = sentiment;
      }
      return ctx;
    }, 10);

    api.logger.info("Plugin Sentiment Analyzer activé");
  },
};

export default sentimentPlugin;
export { analyzeSentiment };