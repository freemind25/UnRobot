/**
 * Module Depth (AWPA — Profondeur / détails concrets)
 *
 * Mesure la densité de détails concrets : chiffres et noms propres.
 * L'IA produit des textes avec peu de données factuelles.
 *
 * Sprint 5 : magic numbers → LIC
 */

import type { AnalysisModule, AnalysisContext, AnalysisModuleResult } from "./AnalysisModule";
import { clampScore as clamp } from "./utils";
import { knowledge } from "./knowledge/registry";
import { detectLanguage } from "./languageDetect";
import { AR_UNIT_RE } from "./knowledge/arabic-constants";


const DIGIT_RE = /\d/g;
const PROPER_NOUN_RE = /(?<=\s)[A-ZÀ-Ý][a-zà-ÿ]{2,}/g;

export const depthModule: AnalysisModule = {
  id: "depth",
  label: "Profondeur",
  weight: knowledge.weight("depth"),

  execute(text: string, ctx: AnalysisContext): AnalysisModuleResult {
    const { words } = ctx;
    if (words.length === 0) return { score: 0 };

    const multiplier = knowledge.multiplier("depth");

    const isArabic = detectLanguage(text).language === "ar";

    const digits = (text.match(DIGIT_RE) || []).length;
    const units = (text.match(AR_UNIT_RE) || []).length;
    const properNouns = isArabic ? 0 : (text.match(PROPER_NOUN_RE) || []).length;
    const concreteDensity = isArabic
      ? (digits + units) / Math.max(1, words.length)
      : (digits + properNouns) / Math.max(1, words.length);
    const score = clamp(100 - concreteDensity * multiplier);

    return {
      score,
      data: {
        digitCount: digits,
        properNounCount: properNouns,
        concreteDensity: Math.round(concreteDensity * 1000) / 1000,
      },
    };
  },
};