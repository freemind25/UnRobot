/**
 * QAF-0-F — Valeurs de référence des 6 métriques du registre scientifique.
 *
 * Ce module calcule et exporte les scores de référence pour chaque métrique
 * sur le corpus N1, segmenté par label (human / ai).
 *
 * Ces valeurs servent de baseline pour les tests de non-régression et
 * de validation scientifique (SVP §4).
 */
import { runModule, type AnalysisContext } from "../../src/lib/analysisRegistry";
import { splitSentences } from "../../src/lib/utils";
import { CORPUS_N1_FULL } from "../datasets/n1/index";
import { filterByLabel } from "../datasets/n1/index";
import { knowledge } from "../../src/lib/knowledge/registry";

/** Les 6 métriques initiales du registre scientifique. */
export const REGISTRY_METRICS = [
  "burstiness", "vocabulary", "perplexity", "entropy", "transition", "voice",
] as const;

export type RegistryMetric = (typeof REGISTRY_METRICS)[number];

function buildCtx(text: string): AnalysisContext {
  const sentences = splitSentences(text);
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  const sentenceLengths = sentences.map((s) => s.trim().split(/\s+/).filter(Boolean).length);
  const wordFreq = new Map<string, number>();
  for (const w of words) wordFreq.set(w, (wordFreq.get(w) || 0) + 1);
  return { sentences, words, sentenceLengths, wordFreq, uniqueWords: new Set(words), textLength: text.length };
}

export interface MetricReference {
  metric: RegistryMetric;
  /** Score moyen sur les textes labelés "human" */
  humanMean: number;
  /** Score moyen sur les textes labelés "ai" */
  aiMean: number;
  /** Écart-type sur les textes "human" */
  humanStd: number;
  /** Écart-type sur les textes "ai" */
  aiStd: number;
  /** Nombre de textes "human" analysés (≥ 50 chars) */
  humanN: number;
  /** Nombre de textes "ai" analysés (≥ 50 chars) */
  aiN: number;
  /** Poids LIC de la métrique */
  weight: number;
}

function computeStats(scores: number[]): { mean: number; std: number } {
  if (scores.length === 0) return { mean: 0, std: 0 };
  const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
  const variance = scores.reduce((a, s) => a + (s - mean) ** 2, 0) / scores.length;
  return { mean, std: Math.sqrt(variance) };
}

/**
 * Calcule les valeurs de référence pour les 6 métriques du registre.
 * Appelé une fois pour générer le snapshot, puis comparé en CI.
 */
export function computeReferenceValues(): MetricReference[] {
  const humanTexts = filterByLabel(CORPUS_N1_FULL, "human").filter((t) => t.text.length >= 50);
  const aiTexts = filterByLabel(CORPUS_N1_FULL, "ai").filter((t) => t.text.length >= 50);

  const references: MetricReference[] = [];

  for (const metricId of REGISTRY_METRICS) {
    const humanScores: number[] = [];
    const aiScores: number[] = [];

    for (const t of humanTexts) {
      const ctx = buildCtx(t.text);
      const result = runModule(metricId, t.text, ctx);
      if (result && result.score >= 0) humanScores.push(result.score);
    }

    for (const t of aiTexts) {
      const ctx = buildCtx(t.text);
      const result = runModule(metricId, t.text, ctx);
      if (result && result.score >= 0) aiScores.push(result.score);
    }

    const humanStats = computeStats(humanScores);
    const aiStats = computeStats(aiScores);

    const metricConfig = knowledge.allMetrics()[metricId];

    references.push({
      metric: metricId,
      humanMean: Math.round(humanStats.mean * 100) / 100,
      aiMean: Math.round(aiStats.mean * 100) / 100,
      humanStd: Math.round(humanStats.std * 100) / 100,
      aiStd: Math.round(aiStats.std * 100) / 100,
      humanN: humanScores.length,
      aiN: aiScores.length,
      weight: metricConfig?.weight ?? 0,
    });
  }

  return references;
}

// Auto-compute on import (side effect for scripts/tests)
export const REFERENCE_VALUES: MetricReference[] = computeReferenceValues();