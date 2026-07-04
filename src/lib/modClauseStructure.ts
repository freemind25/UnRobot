/**
 * Module ClauseStructure (UR-004 — PLI Extension).
 *
 * Analyse la structure des propositions dans chaque phrase :
 * nombre moyen de propositions par phrase et ratio de phrases complexes.
 *
 * Les LLMs tendent à produire des phrases avec un nombre
 * de propositions très régulier (souvent 2-3 par phrase),
 * tandis que les humains varient davantage entre phrases
 * simples (1 proposition) et phrases complexes (4+).
 *
 * Observational (weight = 0) : ne contribue pas au score composite.
 */

import type { AnalysisModule, AnalysisContext, AnalysisModuleResult } from "./AnalysisModule";

/** Approxime le nombre de propositions dans une phrase. */
function countClauses(sentence: string): number {
  // Chaque virgule, point-virgule ou conjonction de coordination/sousordination
  // marque potentiellement une nouvelle proposition
  const commas = (sentence.match(/,/g) || []).length;
  const semicolons = (sentence.match(/;/g) || []).length;

  // Conjonctions courantes FR + EN
  const conjunctions = (sentence.toLowerCase().match(
    /\b(mais|ou|et|donc|or|ni|car|que|quand|lorsque|puisque|parce|comme|si|quoique|and|but|or|yet|for|so|because|since|although|though|while|whereas|if|unless|when|while)\b/g
  ) || []).length;

  return 1 + commas + semicolons + conjunctions;
}

export const clauseStructureModule: AnalysisModule = {
  id: "clauseStructure",
  label: "Structure des propositions",
  weight: 0, // observational — PLI only

  execute(text: string, ctx: AnalysisContext): AnalysisModuleResult {
    const { sentences } = ctx;

    if (sentences.length === 0) {
      return {
        score: 0,
        data: {
          avgClausesPerSentence: 0,
          complexClauseRatio: 0,
          clauseLengthVariance: 0,
          complexityDistribution: "none",
        },
      };
    }

    const clauseCounts = sentences.map(s => countClauses(s));
    const totalClauses = clauseCounts.reduce((a, b) => a + b, 0);
    const avgClauses = totalClauses / sentences.length;

    // Phrases complexes = 3+ propositions
    const complexCount = clauseCounts.filter(c => c >= 3).length;
    const complexRatio = complexCount / sentences.length;

    // Variance du nombre de propositions par phrase
    const mean = avgClauses;
    const variance = clauseCounts.reduce((s, c) => s + (c - mean) ** 2, 0) / sentences.length;

    // Distribution de complexité
    let distribution: string;
    const simpleRatio = clauseCounts.filter(c => c === 1).length / sentences.length;
    if (simpleRatio > 0.5) {
      distribution = "simple-dominant";
    } else if (complexRatio > 0.6) {
      distribution = "complex-dominant";
    } else if (variance < 0.5) {
      distribution = "uniform"; // IA-like
    } else {
      distribution = "mixed"; // humain-like
    }

    return {
      score: 0,
      data: {
        avgClausesPerSentence: Math.round(avgClauses * 100) / 100,
        complexClauseRatio: Math.round(complexRatio * 1000) / 1000,
        clauseLengthVariance: Math.round(variance * 100) / 100,
        complexityDistribution: distribution,
      },
    };
  },
};