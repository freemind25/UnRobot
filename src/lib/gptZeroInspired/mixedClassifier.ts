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
import { analyzeText } from "../textAnalysis";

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

/** Score heuristique rapide d'une phrase (réutilise analyzeText) */
function scoreSentence(sentence: string): number {
  if (sentence.trim().length < 20) return 15; // phrases très courtes = probablement humaines
  const analysis = analyzeText(sentence);
  return analysis.score;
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
  const documentScore = precomputedDocumentScore ?? analyzeText(text).score;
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
    };
  }

  // Scorifier chaque phrase
  const sentenceScores = sentences.map(s => scoreSentence(s));
  const avg = mean(sentenceScores);
  const sd = stdDev(sentenceScores);

  const aiCount = sentenceScores.filter(s => s >= SENTENCE_AI_THRESHOLD).length;
  const humanCount = sentenceScores.filter(s => s <= SENTENCE_HUMAN_THRESHOLD).length;
  const aiRatio = aiCount / sentenceScores.length;
  const humanRatio = humanCount / sentenceScores.length;

  // ── Logique de classification ──────────────────────────────────

  // MIXED : haute variance + des phrases des deux côtés
  const hasBothSides = aiRatio >= MIN_MIXED_RATIO && humanRatio >= MIN_MIXED_RATIO;
  const highVariance = sd >= MIN_MIXED_STD_DEV;

  if (hasBothSides && highVariance) {
    return {
      classification: "mixed",
      label: "Contenu mixte IA/Humain",
      avgSentenceScore: Math.round(avg * 10) / 10,
      stdDev: Math.round(sd * 10) / 10,
      aiSentenceRatio: Math.round(aiRatio * 1000) / 1000,
      humanSentenceRatio: Math.round(humanRatio * 1000) / 1000,
      documentScore,
      sentenceCount: sentences.length,
    };
  }

  // AI : majorité de phrases au-dessus du seuil
  if (aiRatio > 0.6) {
    return {
      classification: "ai",
      label: "Généré par IA",
      avgSentenceScore: Math.round(avg * 10) / 10,
      stdDev: Math.round(sd * 10) / 10,
      aiSentenceRatio: Math.round(aiRatio * 1000) / 1000,
      humanSentenceRatio: Math.round(humanRatio * 1000) / 1000,
      documentScore,
      sentenceCount: sentences.length,
    };
  }

  // HUMAN : majorité de phrases en dessous du seuil
  return {
    classification: "human",
    label: "Écriture humaine",
    avgSentenceScore: Math.round(avg * 10) / 10,
    stdDev: Math.round(sd * 10) / 10,
    aiSentenceRatio: Math.round(aiRatio * 1000) / 1000,
    humanSentenceRatio: Math.round(humanRatio * 1000) / 1000,
    documentScore,
    sentenceCount: sentences.length,
  };
}