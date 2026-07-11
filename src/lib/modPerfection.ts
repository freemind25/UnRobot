/**
 * Module Perfection (AWPA — Absence d'oralité)
 *
 * Détecte l'absence de marques d'oralité (informalités, ellipses).
 * L'IA produit un style trop lisse, sans imperfections humaines.
 *
 * Sprint 5 : magic numbers → LIC
 */

import type { AnalysisModule, AnalysisContext, AnalysisModuleResult } from "./AnalysisModule";
import { clampScore as clamp } from "./utils";
import { knowledge } from "./knowledge/registry";
import { detectLanguage } from "./languageDetect";
import { AR_INFORMAL_MARKERS } from "./knowledge/arabic-constants";


const INFORMAL_FR = /\b(bah|ben|du coup|genre|truc|ouais|franchement|carrément)\b/gi;
const INFORMAL_EN = /\b(well|i mean|like|you know|honestly|basically|stuff|gonna|gotta)\b/gi;
const ELLIPSIS_RE = /\.\.\.|…/g;
const HESITATION_RE = /\b(euh|hum|hein|hmm)\b/gi;
const INTERJECTION_RE = /\b(ah|mince|zut|merde|bof|chouette|ouf|aïe|pouah|bouh|bravo|chut|fi|holà)\b/gi;
const EMDASH_RE = /—/g;

export const perfectionModule: AnalysisModule = {
  id: "perfection",
  label: "Perfection (oralité)",
  weight: knowledge.weight("perfection"),

  execute(text: string, ctx: AnalysisContext): AnalysisModuleResult {
    const { sentences } = ctx;
    if (sentences.length === 0) return { score: 0 };

    const multiplier = knowledge.multiplier("perfection");

    // Language detection
    const lang = detectLanguage(text).language;

    const isArabic = lang === "ar";
    const isEnglish = lang === "en";

    // Informal markers (language-aware with fallback)
    const frInformal = (text.match(INFORMAL_FR) || []).length;
    const enInformal = (text.match(INFORMAL_EN) || []).length;
    let informalMarkers: number;
    if (isEnglish) {
      informalMarkers = enInformal > 0 ? enInformal : frInformal;
    } else {
      informalMarkers = frInformal > 0 ? frInformal : enInformal;
    }

    let arInformalMarkers = 0;
    if (isArabic) {
      for (const marker of AR_INFORMAL_MARKERS) {
        const re = new RegExp(marker.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g");
        const matches = text.match(re) || [];
        arInformalMarkers += matches.length;
      }
    }

    const ellipsis = (text.match(ELLIPSIS_RE) || []).length;
    const hesitations = (text.match(HESITATION_RE) || []).length;
    const interjections = (text.match(INTERJECTION_RE) || []).length;
    const emDashMatches = text.match(EMDASH_RE);
    const emDashPauses = emDashMatches ? Math.floor(emDashMatches.length / 2) : 0;

    const oralCount = informalMarkers + arInformalMarkers + ellipsis + hesitations + interjections + emDashPauses;
    const informalDensity = oralCount / Math.max(1, sentences.length);
    const score = clamp(100 - informalDensity * multiplier);

    return {
      score,
      data: {
        lang,
        informalCount: informalMarkers,
        ellipsisCount: ellipsis,
        hesitations,
        interjections,
        emDashPauses,
        density: Math.round(informalDensity * 1000) / 1000,
      },
    };
  },
};