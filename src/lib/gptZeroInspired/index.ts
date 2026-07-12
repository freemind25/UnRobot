/**
 * gptZeroPipeline.ts — Pipeline d'orchestration des 6 améliorations
 * inspirées de GPTZero.
 *
 * Ce module encapsule les 5 sous-modules + le barrel export :
 * 1. confidenceCategories — 5 niveaux de confiance
 * 2. mixedClassifier — Classification ternaire HUMAN/MIXED/AI
 * 3. hmmSmoother — Lissage HMM des scores par phrase
 * 4. documentWeighting — Pondération par distribution (variance/skewness/kurtosis)
 * 5. eslPreClassifier — Pré-classification natif vs non-natif
 * 6. paraphraseShield — Détection de contournement
 *
 * Il expose une seule fonction `enhanceAnalysis()` qui enrichit
 * le résultat de `analyzeText()` avec toutes les améliorations.
 */

// ── Barrel exports ─────────────────────────────────────────────────

export { computeConfidenceCategory, getConfidenceColor, type ConfidenceCategory, type ConfidenceResult } from "./confidenceCategories";
export { classifyDocument, type DocumentClassification, type MixedClassificationResult } from "./mixedClassifier";
export { smoothWithHMM, getSmoothedScores, type HMMState, type HMMSentenceResult } from "./hmmSmoother";
export { weightByDistribution, type DocumentWeightingResult } from "./documentWeighting";
export { classifyESL, getESLAdjustment, type ESLResult } from "./eslPreClassifier";
export { detectBypassAttempt, type ParaphraseShieldResult } from "./paraphraseShield";

// ── Type agrégé ───────────────────────────────────────────────────

import type { ConfidenceResult } from "./confidenceCategories";
import type { MixedClassificationResult } from "./mixedClassifier";
import type { DocumentWeightingResult } from "./documentWeighting";
import type { ESLResult } from "./eslPreClassifier";
import type { ParaphraseShieldResult } from "./paraphraseShield";
import type { HMMSentenceResult } from "./hmmSmoother";

export interface GPTZeroEnhancement {
  confidence: ConfidenceResult;
  mixedClassification: MixedClassificationResult;
  documentWeighting: DocumentWeightingResult;
  esl: ESLResult;
  paraphraseShield: ParaphraseShieldResult;
  /** Score final ajusté (après ESL + distribution + paraphrase) */
  finalAdjustedScore: number;
  /** Résultats HMM par phrase (highlighting) */
  hmmResults: HMMSentenceResult[];
  /** Phrases du document (pour correspondance UI) */
  sentences: string[];
}

// ── Pipeline ───────────────────────────────────────────────────────

import { computeConfidenceCategory } from "./confidenceCategories";
import { classifyDocument } from "./mixedClassifier";
import { weightByDistribution } from "./documentWeighting";
import { classifyESL, getESLAdjustment } from "./eslPreClassifier";
import { detectBypassAttempt } from "./paraphraseShield";
import { smoothWithHMM } from "./hmmSmoother";
import { splitSentences } from "../utils";

/**
 * Enrichit une analyse avec les 6 améliorations GPTZero-style.
 *
 * @param text - Texte original
 * @param compositeScore - Score composite de `analyzeText()`
 * @returns GPTZeroEnhancement avec tous les résultats enrichis
 */
export function enhanceAnalysis(
  text: string,
  compositeScore: number,
): GPTZeroEnhancement {
  // 1. Confidence categories (5 niveaux)
  const confidence = computeConfidenceCategory(compositeScore, text);

  // 2. Mixed classification (HUMAN / MIXED / AI) — fournit aussi les scores par phrase
  const mixedClassification = classifyDocument(text, compositeScore);

  // 3. HMM smoothing des scores par phrase
  const hmmResults = smoothWithHMM(mixedClassification.sentenceScores);

  // 4. Document weighting (variance, skewness, kurtosis)
  const documentWeighting = weightByDistribution(text, compositeScore);

  // 5. ESL pre-classifier
  const esl = classifyESL(text);
  const eslAdjustment = getESLAdjustment(esl);

  // 6. Paraphrase shield
  const paraphraseShield = detectBypassAttempt(text);

  // 7. Score final ajusté
  // Appliquer : ESL adjustment → distribution weighting → paraphrase boost
  let finalScore = compositeScore;

  // ESL : réduire le score si non-natif (réduire les faux positifs)
  if (esl.isESL) {
    finalScore = Math.round(finalScore * eslAdjustment);
  }

  // Distribution : ajuster par variance/skewness/kurtosis
  finalScore = documentWeighting.adjustedScore;

  // Paraphrase shield : si contournement détecté, boost le score
  // (un texte qu'on essaie de cacher est probablement IA)
  if (paraphraseShield.bypassDetected) {
    const boost = 1 + (paraphraseShield.score / 200); // max +50%
    finalScore = Math.round(Math.min(100, finalScore * boost));
  }

  return {
    confidence,
    mixedClassification,
    documentWeighting,
    esl,
    paraphraseShield,
    finalAdjustedScore: Math.max(0, Math.min(100, finalScore)),
    hmmResults,
    sentences: splitSentences(text),
  };
}