/**
 * Vague 3 — Benchmark Engine
 *
 * Exécute un benchmark complet sur un corpus d'échantillons annotés.
 * Utilise la fonction `analyzeText` comme source unique de vérité.
 * Seules les classifications "ai" et "human" sont comptabilisées
 * dans le calcul F1 ; "indeterminate" et "insufficient" sont exclues.
 */

import { analyzeText } from "../textAnalysis";
import type { V3BenchmarkResult, V3CorpusManifest, CorpusType } from "./corpusSchema";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface BenchmarkConfig {
  corpusManifest: V3CorpusManifest;
  samples: Array<{ text: string; expectedLabel: "human" | "ai" }>;
  version: string;
}

// ---------------------------------------------------------------------------
// Core
// ---------------------------------------------------------------------------

/**
 * Exécute un benchmark complet : analyse chaque échantillon, compare avec
 * l'étiquette attendue, calcule précision/rappel/F1.
 *
 * Les échantillons classés "indeterminate" ou "insufficient" sont exclus
 * du calcul de précision/rappel/F1 mais sont comptés dans l'accuracy,
 * le taux de faux positifs, le taux de faux négatifs et le taux indéterminé.
 */
export function runBenchmark(config: BenchmarkConfig): V3BenchmarkResult {
  let tp = 0;
  let fp = 0;
  let fn = 0;
  let tn = 0;
  let correct = 0;

  // Per-domain accumulators (only for "ai" and "human" classifications)
  const domainCounts: Record<
    string,
    { tp: number; fp: number; fn: number; total: number }
  > = {};

  // Per-length accumulators
  const lengthCounts: Record<
    string,
    { tp: number; fp: number; fn: number; total: number }
  > = {};

  for (let i = 0; i < config.samples.length; i++) {
    const sample = config.samples[i];
    const result = analyzeText(sample.text);
    const classification = result.classification;
    const isAI = sample.expectedLabel === "ai";

    // Length bucket
    const wordCount = sample.text.split(/\s+/).filter(Boolean).length;
    let lengthBucket: string;
    if (wordCount < 200) lengthBucket = "short";
    else if (wordCount <= 500) lengthBucket = "medium";
    else lengthBucket = "long";

    // Domain from manifest or default
    const domain = "unknown";

    // NB: "indeterminate"/"insufficient" n'existent plus dans TextClassification
    // (knowledge/types.ts) — ce bloc était mort ; le compteur `indeterminate` est
    // conservé (toujours 0) pour stabilité de l'interface de résultat.

    // Treat all AI-origin classifications as "ai" for benchmark purposes
    const isAIClassification =
      classification === "ai" ||
      classification === "ai_humanized" ||
      classification === "ai_paraphrased";

    if (isAIClassification) {
      if (isAI) {
        tp++;
        correct++;
      } else {
        fp++;
      }
    } else {
      // classified as "human"
      if (isAI) {
        fn++;
      } else {
        tn++;
        correct++;
      }
    }

    // Per-domain
    if (!domainCounts[domain]) domainCounts[domain] = { tp: 0, fp: 0, fn: 0, total: 0 };
    domainCounts[domain].total++;
    if (classification === "ai") {
      if (isAI) domainCounts[domain].tp++;
      else domainCounts[domain].fp++;
    } else {
      if (isAI) domainCounts[domain].fn++;
    }

    // Per-length
    if (!lengthCounts[lengthBucket]) lengthCounts[lengthBucket] = { tp: 0, fp: 0, fn: 0, total: 0 };
    lengthCounts[lengthBucket].total++;
    if (classification === "ai") {
      if (isAI) lengthCounts[lengthBucket].tp++;
      else lengthCounts[lengthBucket].fp++;
    } else {
      if (isAI) lengthCounts[lengthBucket].fn++;
    }
  }

  const total = config.samples.length;

  // F1 metrics (only from "ai"/"human" classifications)
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1Score = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

  // Overall metrics (all samples)
  const accuracy = total > 0 ? correct / total : 0;
  const falsePositiveRate = fp + tn > 0 ? fp / (fp + tn) : 0;
  const falseNegativeRate = tp + fn > 0 ? fn / (tp + fn) : 0;
  // "indeterminate"/"insufficient" n'existent plus dans TextClassification :
  // aucun échantillon ne peut être classé indéterminé → taux constant à 0.
  const indeterminateRate = 0;

  // Per-domain metrics
  const perDomainMetrics: Record<string, { precision: number; recall: number; f1Score: number }> = {};
  for (const [d, c] of Object.entries(domainCounts)) {
    const p = c.tp + c.fp > 0 ? c.tp / (c.tp + c.fp) : 0;
    const r = c.tp + c.fn > 0 ? c.tp / (c.tp + c.fn) : 0;
    const f = p + r > 0 ? (2 * p * r) / (p + r) : 0;
    perDomainMetrics[d] = { precision: p, recall: r, f1Score: f };
  }

  // Per-length metrics
  const perLengthMetrics: Record<string, { precision: number; recall: number; f1Score: number }> = {};
  for (const [l, c] of Object.entries(lengthCounts)) {
    const p = c.tp + c.fp > 0 ? c.tp / (c.tp + c.fp) : 0;
    const r = c.tp + c.fn > 0 ? c.tp / (c.tp + c.fn) : 0;
    const f = p + r > 0 ? (2 * p * r) / (p + r) : 0;
    perLengthMetrics[l] = { precision: p, recall: r, f1Score: f };
  }

  return {
    benchmarkId: config.corpusManifest.id,
    corpusId: config.corpusManifest.id,
    version: config.version,
    timestamp: new Date().toISOString(),
    metrics: {
      precision: Math.round(precision * 10000) / 10000,
      recall: Math.round(recall * 10000) / 10000,
      f1Score: Math.round(f1Score * 10000) / 10000,
      accuracy: Math.round(accuracy * 10000) / 10000,
      falsePositiveRate: Math.round(falsePositiveRate * 10000) / 10000,
      falseNegativeRate: Math.round(falseNegativeRate * 10000) / 10000,
      indeterminateRate: Math.round(indeterminateRate * 10000) / 10000,
    },
    perDomainMetrics,
    perLengthMetrics,
  };
}