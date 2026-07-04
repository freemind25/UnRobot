/**
 * Module PunctuationRhythm (UR-004 — PLI Extension).
 *
 * Analyse le rythme de ponctuation d'un texte.
 * Les LLMs produisent une ponctuation anormalement uniforme :
 * - très peu de points d'exclamation ou d'interrogation
 * - ratio virgule/point prévisible
 * - absence de tirets cadratins
 *
 * Observational (weight = 0) : ne contribue pas au score composite,
 * mais enrichit le profil linguistique (PLI).
 */

import type { AnalysisModule, AnalysisContext, AnalysisModuleResult } from "./AnalysisModule";
import { knowledge } from "./knowledge/registry";

/** Compte les occurrences d'un pattern dans le texte. */
function countPattern(text: string, pattern: RegExp): number {
  return (text.match(pattern) || []).length;
}

export const punctuationRhythmModule: AnalysisModule = {
  id: "punctuationRhythm",
  label: "Rythme de ponctuation",
  weight: 0, // observational — PLI only

  execute(text: string, ctx: AnalysisContext): AnalysisModuleResult {
    const { words } = ctx;
    const minWords = knowledge.metric("punctuationRhythm").minWords ?? 10;

    if (words.length < minWords) {
      return {
        score: 0,
        data: {
          periodsPer100: 0, commasPer100: 0, semicolonsPer100: 0,
          colonsPer100: 0, questionMarksPer100: 0, exclamationMarksPer100: 0,
          emDashesPer100: 0, uniformityIndex: 0,
        },
      };
    }

    const factor = 100 / words.length;
    const periods = countPattern(text, /\./g) * factor;
    const commas = countPattern(text, /,/g) * factor;
    const semicolons = countPattern(text, /;/g) * factor;
    const colons = countPattern(text, /:/g) * factor;
    const questionMarks = countPattern(text, /\?/g) * factor;
    const exclamationMarks = countPattern(text, /!/g) * factor;
    const emDashes = countPattern(text, /—/g) * factor;

    // Indice d'uniformité : un texte IA a un profil de ponctuation très plat
    // (presque uniquement des virgules et des points, peu de variation)
    const punctuationTypes = [periods, commas, semicolons, colons, questionMarks, exclamationMarks, emDashes];
    const nonZeroTypes = punctuationTypes.filter(p => p > 0).length;
    // Texte naturel : 3-5 types de ponctuation. IA : souvent 2 (point + virgule)
    const maxTypes = 7;
    const diversityRatio = nonZeroTypes / maxTypes;

    // Score d'uniformité (0 = très uniforme/IA, 100 = très diversifié/humain)
    // On retourne 0 car c'est observational, mais le data enrichit le PLI
    const uniformityIndex = Math.round(diversityRatio * 100);

    return {
      score: 0,
      data: {
        periodsPer100: Math.round(periods * 100) / 100,
        commasPer100: Math.round(commas * 100) / 100,
        semicolonsPer100: Math.round(semicolons * 100) / 100,
        colonsPer100: Math.round(colons * 100) / 100,
        questionMarksPer100: Math.round(questionMarks * 100) / 100,
        exclamationMarksPer100: Math.round(exclamationMarks * 100) / 100,
        emDashesPer100: Math.round(emDashes * 100) / 100,
        uniformityIndex,
      },
    };
  },
};