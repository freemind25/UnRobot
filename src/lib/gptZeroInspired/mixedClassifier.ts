/**
 * mixedClassifier.ts — Classification ternaire HUMAN / MIXED / AI.
 *
 * Inspiré de GPTZero qui fut le premier à introduire la classification
 * "mixed" (humain + IA mélangés). Notre approche analyse la distribution
 * des scores par phrase pour détecter l'hétérogénéité.
 *
 * Logique :
 * - Si toutes les phrases sont basses → HUMAN
 * - Si toutes les phrases sont hautes → AI
 * - Si la distribution est bimodale ou la variance est élevée → MIXED
 */

import { splitSentences } from "../utils";

// ── Types ──────────────────────────────────────────────────────────

export type DocumentClassification = "human" | "mixed" | "ai";

export interface MixedClassificationResult {
  classification: DocumentClassification;
  label: string;
  /** Score moyen des phrases */
  avgSentenceScore: number;
  /** Écart-type des scores par phrase */
  stdDev: number;
  /** Proportion de phrases au-dessus du seuil IA */
  aiSentenceRatio: number;
  /** Proportion de phrases en zone humaine */
  humanSentenceRatio: number;
  /** Score du document (composite) */
  documentScore: number;
  /** Nombre total de phrases */
  sentenceCount: number;
  /** Scores par phrase (bruts) — réutilisés par HMM et documentWeighting */
  sentenceScores: number[];
}

// ── Seuils ─────────────────────────────────────────────────────────

/** Score par phrase au-dessus duquel une phrase est considérée "IA" */
const SENTENCE_AI_THRESHOLD = 50;
/** Score par phrase en-dessous duquel une phrase est "humaine" */
const SENTENCE_HUMAN_THRESHOLD = 30;
/**
 * Variance minimale pour considérer un document comme "mixte".
 * Si l'écart-type des scores est > ce seuil ET il y a des phrases
 * des deux côtés → MIXED.
 */
const MIN_MIXED_STD_DEV = 12;
/**
 * Ratio minimum de phrases IA ET humaines pour déclarer MIXED.
 * Évite de déclarer MIXED si 95% des phrases sont d'un côté.
 */
const MIN_MIXED_RATIO = 0.15;

// ── Statistiques ────────────────────────────────────────────────────

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function stdDev(values: number[]): number {
  if (values.length < 2) return 0;
  const m = mean(values);
  const variance = values.reduce((sum, v) => sum + (v - m) ** 2, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

// ── Score rapide par phrase ─────────────────────────────────────────

/**
 * Heuristique légère pour scorer une phrase sans appeler analyzeText.
 * Évite la récursion enhanceAnalysis → classifyDocument → analyzeText.
 */
function heuristicQuickScore(sentence: string): number {
  let score = 20;
  const lower = sentence.toLowerCase();
  const words = lower.match(/\b[\wàâäéèêëîïôöùûüç]+\b/g) || [];
  if (words.length === 0) return 20;

  const aiConnectors = /\b(en outre|par conséquent|il est important de noter|en d'autres termes|de plus|en effet|il convient de|il faut noter|d'une part|d'autre part|il s'ensuit|en somme|en conclusion|premièrement|deuxièmement|en premier lieu|en second lieu)\b/i;
  const connectorMatches = lower.match(aiConnectors);
  if (connectorMatches) score += connectorMatches.length * 8;

  const unique = new Set(words).size;
  const uniqueRatio = unique / words.length;
  if (uniqueRatio < 0.6) score += 15;
  else if (uniqueRatio < 0.75) score += 5;

  const hasPersonalPronoun = /\b(je|nous|mon|ma|mes|notre|nos|tu|vos|je me|j'en|j'y|mien|nôtre)\b/i.test(lower);
  if (!hasPersonalPronoun && words.length > 8) score += 10;

  if (words.length > 25) score += 5;

  return Math.min(100, score);
}

/** Score heuristique rapide d'une phrase (sans récursion via analyzeText).
 *  Les phrases < 20 chars → humain (15).
 *  Les phrases 20-49 chars → neutre (25).
 *  Les phrases ≥ 50 chars → heuristique rapide (pas d'analyzeText).
 */
function scoreSentence(sentence: string): number {
  if (sentence.trim().length < 20) return 15;
  if (sentence.length < 50) return 25;
  return heuristicQuickScore(sentence);
}

// ── API publique ────────────────────────────────────────────────────

/**
 * Classification ternaire d'un document : HUMAN / MIXED / AI.
 *
 * @param text - Texte complet à analyser
 * @param precomputedDocumentScore - Score composite déjà calculé (optimisation)
 * @returns MixedClassificationResult
 */
export function classifyDocument(
  text: string,
  precomputedDocumentScore?: number,
): MixedClassificationResult {
  const documentScore = precomputedDocumentScore ?? 0;
  const sentences = splitSentences(text);

  // Pour les très courts textes, se baser sur le score document
  if (sentences.length < 3) {
    const cls: DocumentClassification = documentScore < 40 ? "human" : documentScore > 65 ? "ai" : "mixed";
    return {
      classification: cls,
      label: cls === "human" ? "Écriture humaine" : cls === "ai" ? "Généré par IA" : "Contenu mixte IA/Humain",
      avgSentenceScore: documentScore,
      stdDev: 0,
      aiSentenceRatio: documentScore > 50 ? 1 : 0,
      humanSentenceRatio: documentScore < 30 ? 1 : 0,
      documentScore,
      sentenceCount: sentences.length,
      sentenceScores: [documentScore],
    };
  }

  // Scorifier chaque phrase
  const sentenceScores = sentences.map(s => scoreSentence(s));
  const avg = mean(sentenceScores);
  const sd = stdDev(sentenceScores);

  // Pré-calcul pour les retours
  const baseResult = {
    avgSentenceScore: Math.round(avg * 10) / 10,
    stdDev: Math.round(sd * 10) / 10,
    aiSentenceRatio: 0,
    humanSentenceRatio: 0,
    documentScore,
    sentenceCount: sentences.length,
    sentenceScores,
  };

  const aiCount = sentenceScores.filter(s => s >= SENTENCE_AI_THRESHOLD).length;
  const humanCount = sentenceScores.filter(s => s <= SENTENCE_HUMAN_THRESHOLD).length;
  const aiRatio = aiCount / sentenceScores.length;
  const humanRatio = humanCount / sentenceScores.length;

  // ── Logique de classification ──────────────────────────────────

  // MIXED : haute variance + des phrases des deux côtés
  const hasBothSides = aiRatio >= MIN_MIXED_RATIO && humanRatio >= MIN_MIXED_RATIO;
  const highVariance = sd >= MIN_MIXED_STD_DEV;

  if (hasBothSides && highVariance) {
    return { ...baseResult, classification: "mixed", label: "Contenu mixte IA/Humain", aiSentenceRatio: Math.round(aiRatio * 1000) / 1000, humanSentenceRatio: Math.round(humanRatio * 1000) / 1000 };
  }

  // AI : majorité de phrases au-dessus du seuil
  if (aiRatio > 0.6) {
    return { ...baseResult, classification: "ai", label: "Généré par IA", aiSentenceRatio: Math.round(aiRatio * 1000) / 1000, humanSentenceRatio: Math.round(humanRatio * 1000) / 1000 };
  }

  // HUMAN : majorité de phrases en dessous du seuil
  return { ...baseResult, classification: "human", label: "Écriture humaine", aiSentenceRatio: Math.round(aiRatio * 1000) / 1000, humanSentenceRatio: Math.round(humanRatio * 1000) / 1000 };
}