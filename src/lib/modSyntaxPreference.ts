/**
 * Module SyntaxPreference (UR-004 — PLI Extension).
 *
 * Analyse les préférences syntaxiques d'un texte :
 * proportion de phrases commençant par un sujet, un adverbe,
 * une conjonction ou une préposition.
 *
 * Les LLMs ont une préférence marquée pour les sujets en début
 * de phrase (~85-90%), tandis que les humains varient davantage
 * avec des incipits adverbiaux, conjonctifs et prépositionnels.
 *
 * Observational (weight = 0) : ne contribue pas au score composite.
 */

import type { AnalysisModule, AnalysisContext, AnalysisModuleResult } from "./AnalysisModule";

const ADVERBS = new Set([
  "aussi", "alors", "ensuite", "puis", "d'abord", "peut-être", "souvent", "toujours",
  "jamais", "bien", "mal", "vite", "lentement", "encore", "déjà", "bientôt", "hier",
  "aujourd'hui", "demain", "ici", "là", "partout", "ailleurs", "dedans", "dehors",
  "avant", "après", "tôt", "tard", "seulement", "juste", "presque", "environ",
  "complètement", "vraiment", "fortement", "peu", "beaucoup", "très", "trop",
  "also", "then", "next", "first", "last", "often", "always", "never",
  "well", "badly", "quickly", "slowly", "still", "already", "soon", "yesterday",
  "today", "tomorrow", "here", "there", "everywhere", "elsewhere", "inside",
  "outside", "early", "late", "almost", "completely", "really", "strongly", "hardly",
  "very", "too", "not", "however", "moreover", "furthermore", "nevertheless",
  "nonetheless", "meanwhile", "otherwise", "therefore", "thus", "hence",
]);

const CONJUNCTIONS = new Set([
  "mais", "ou", "et", "donc", "or", "ni", "car", "que", "quand", "lorsque",
  "puisque", "parce", "comme", "si", "quoique", "toutefois", "cependant",
  "néanmoins", "enfin", "sinon",
  "and", "but", "or", "nor", "for", "yet", "so", "because", "since",
  "although", "though", "while", "whereas", "if", "unless", "until", "when",
  "whenever", "wherever",
]);

const PREPOSITIONS = new Set([
  "à", "au", "aux", "avec", "chez", "dans", "de", "des", "du", "en",
  "entre", "par", "pour", "sans", "sous", "sur", "vers", "contre",
  "depuis", "pendant", "avant", "après", "jusque", "derrière", "devant",
  "in", "on", "at", "by", "for", "with", "about", "against", "between",
  "through", "during", "before", "after", "above", "below", "from", "up",
  "down", "of", "off", "over", "under", "to", "into", "onto", "upon",
  "within", "without", "along", "among", "around", "behind", "beside",
]);

type StartCategory = "subject" | "adverb" | "conjunction" | "preposition" | "other";

function classifyStart(word: string): StartCategory {
  const w = word.toLowerCase().replace(/[''']/g, "");
  if (ADVERBS.has(w)) return "adverb";
  if (CONJUNCTIONS.has(w)) return "conjunction";
  if (PREPOSITIONS.has(w)) return "preposition";
  return "subject";
}

export const syntaxPreferenceModule: AnalysisModule = {
  id: "syntaxPreference",
  label: "Préférence syntaxique",
  weight: 0, // observational — PLI only

  execute(text: string, ctx: AnalysisContext): AnalysisModuleResult {
    const { sentences } = ctx;

    if (sentences.length === 0) {
      return {
        score: 0,
        data: {
          subjectFirstRatio: 0, adverbFirstRatio: 0,
          conjunctionFirstRatio: 0, prepositionFirstRatio: 0,
          otherFirstRatio: 0, variationIndex: 0,
        },
      };
    }

    const counts: Record<StartCategory, number> = {
      subject: 0, adverb: 0, conjunction: 0, preposition: 0, other: 0,
    };

    for (const s of sentences) {
      const trimmed = s.trimStart();
      const m = trimmed.match(/^\S+/);
      if (!m) { counts.other++; continue; }
      counts[classifyStart(m[0])]++;
    }

    const total = sentences.length;
    const subjectFirstRatio = counts.subject / total;
    const adverbFirstRatio = counts.adverb / total;
    const conjunctionFirstRatio = counts.conjunction / total;
    const prepositionFirstRatio = counts.preposition / total;
    const otherFirstRatio = counts.other / total;

    // Indice de variation : un texte humain a une distribution plus étalée
    // LLM : ~85-95% sujet, le reste quasi nul
    // Humain : ~60-75% sujet, 5-15% adverbe, 5-10% conjonction, etc.
    const entropy = [subjectFirstRatio, adverbFirstRatio, conjunctionFirstRatio,
      prepositionFirstRatio, otherFirstRatio].reduce((h, p) => {
        if (p <= 0) return h;
        return h - p * Math.log2(p);
      }, 0);
    const maxEntropy = Math.log2(5); // 5 catégories
    const variationIndex = Math.round((entropy / maxEntropy) * 100);

    return {
      score: 0,
      data: {
        subjectFirstRatio: Math.round(subjectFirstRatio * 1000) / 1000,
        adverbFirstRatio: Math.round(adverbFirstRatio * 1000) / 1000,
        conjunctionFirstRatio: Math.round(conjunctionFirstRatio * 1000) / 1000,
        prepositionFirstRatio: Math.round(prepositionFirstRatio * 1000) / 1000,
        otherFirstRatio: Math.round(otherFirstRatio * 1000) / 1000,
        variationIndex,
      },
    };
  },
};