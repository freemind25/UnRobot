/**
 * S-006 to S-010 — Benchmark Framework
 *
 * Provides a type-safe, reproducible way to measure AI-text detection
 * performance against the extended corpus (S-004 / S-005).
 */

import type { CorpusEntry } from '../extendedCorpus'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type BenchmarkMetric =
  | 'precision'
  | 'recall'
  | 'f1'
  | 'indeterminateRate'
  | 'falsePositiveRate'

export interface BenchmarkConfig {
  id: string // "S-006"
  name: string // "Benchmark GPT-5"
  targetModel: string // "gpt-5"
  corpusId: string // "S-004"
  metrics: BenchmarkMetric[]
  threshold: number // minimum F1 to pass (e.g. 0.85)
  regressionDelta: number // max allowed regression (e.g. 0.02)
}

export interface BenchmarkResult {
  benchmarkId: string
  timestamp: string
  totalSamples: number
  truePositive: number // AI correctly detected as AI
  trueNegative: number // Human correctly detected as human
  falsePositive: number // Human falsely flagged as AI
  falseNegative: number // AI missed (classified as human/indeterminate)
  indeterminate: number // neither human nor AI
  precision: number // TP / (TP + FP)
  recall: number // TP / (TP + FN)  (excluding indeterminate)
  f1: number // 2 * P * R / (P + R)
  indeterminateRate: number // indeterminate / total
  falsePositiveRate: number // FP / (FP + TN)
  passed: boolean // F1 >= threshold AND regressionDelta respected
  perDomainResults: Record<string, { precision: number; recall: number; f1: number }>
  previousF1?: number // for delta comparison
  delta?: number // change from previous
}

/** Shape returned by the analysis function provided to runBenchmark. */
export interface AnalysisOutput {
  score: number
  classification: string
  forensicsScore: number
  perfectionScore: number
  voiceScore: number
  depthScore: number
  vocabularyScore: number
}

// ---------------------------------------------------------------------------
// Benchmark Configs (S-006 … S-010)
// ---------------------------------------------------------------------------

export const BENCHMARK_CONFIGS: BenchmarkConfig[] = [
  {
    id: 'S-006',
    name: 'Benchmark GPT-5',
    targetModel: 'gpt-5',
    corpusId: 'S-004',
    metrics: ['precision', 'recall', 'f1', 'indeterminateRate', 'falsePositiveRate'],
    threshold: 0.85,
    regressionDelta: 0.02,
  },
  {
    id: 'S-007',
    name: 'Benchmark Claude',
    targetModel: 'claude',
    corpusId: 'S-004',
    metrics: ['precision', 'recall', 'f1', 'indeterminateRate', 'falsePositiveRate'],
    threshold: 0.85,
    regressionDelta: 0.02,
  },
  {
    id: 'S-008',
    name: 'Benchmark Gemini',
    targetModel: 'gemini',
    corpusId: 'S-004',
    metrics: ['precision', 'recall', 'f1', 'indeterminateRate', 'falsePositiveRate'],
    threshold: 0.80,
    regressionDelta: 0.02,
  },
  {
    id: 'S-009',
    name: 'Benchmark Mistral',
    targetModel: 'mistral',
    corpusId: 'S-004',
    metrics: ['precision', 'recall', 'f1', 'indeterminateRate', 'falsePositiveRate'],
    threshold: 0.85,
    regressionDelta: 0.02,
  },
  {
    id: 'S-010',
    name: 'Benchmark Humanizers',
    targetModel: 'humanized', // humanized AI text
    corpusId: 'S-005',
    metrics: ['precision', 'recall', 'f1', 'indeterminateRate', 'falsePositiveRate'],
    threshold: 0.70,
    regressionDelta: 0.02,
  },
]

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Extract a domain key from a CorpusEntry label. */
function extractDomain(entry: CorpusEntry): string {
  // Labels follow the pattern "Source — Category", e.g. "GPT-4 — Essai argumentatif"
  const parts = entry.label.split('—').map(s => s.trim())
  return parts.length > 1 ? parts[1] : entry.source
}

function computeMetricsFromCounts(counts: {
  tp: number
  tn: number
  fp: number
  fn: number
  indeterminate: number
}): { precision: number; recall: number; f1: number } {
  const precision =
    counts.tp + counts.fp > 0 ? counts.tp / (counts.tp + counts.fp) : 0
  const recall =
    counts.tp + counts.fn > 0 ? counts.tp / (counts.tp + counts.fn) : 0
  const f1 =
    precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0
  return { precision, recall, f1 }
}

// ---------------------------------------------------------------------------
// Core function
// ---------------------------------------------------------------------------

/**
 * Run a benchmark over a list of corpus entries.
 *
 * @param entries     Corpus entries to evaluate against.
 * @param config      Benchmark configuration (threshold, regression delta, …).
 * @param analyzeFn   Analysis function — called once per entry.
 * @param previousF1  Optional previous F1 for regression-delta comparison.
 */
export function runBenchmark(
  entries: CorpusEntry[],
  config: BenchmarkConfig,
  analyzeFn: (text: string) => AnalysisOutput,
  previousF1?: number,
): BenchmarkResult {
  let tp = 0
  let tn = 0
  let fp = 0
  let fn = 0
  let indeterminate = 0

  // Per-domain accumulators
  const domainCounts: Record<
    string,
    { tp: number; tn: number; fp: number; fn: number; indeterminate: number }
  > = {}

  for (const entry of entries) {
    const result = analyzeFn(entry.text)
    const classification = result.classification.toLowerCase()
    const isAI = entry.source !== 'human'

    const domain = extractDomain(entry)
    if (!domainCounts[domain]) {
      domainCounts[domain] = { tp: 0, tn: 0, fp: 0, fn: 0, indeterminate: 0 }
    }

    if (classification === 'indeterminate') {
      indeterminate++
      domainCounts[domain].indeterminate++
      // Indeterminate is neither TP nor TN — for AI entries it's a miss (FN),
      // for human entries we still count it as neither TN nor FP.
      // Spec says: indeterminate counts as "neither TP nor FN" so we don't
      // increment FN for AI entries classified as indeterminate.
    } else if (classification === 'ai') {
      if (isAI) {
        tp++
        domainCounts[domain].tp++
      } else {
        fp++
        domainCounts[domain].fp++
      }
    } else {
      // classified as human
      if (isAI) {
        fn++
        domainCounts[domain].fn++
      } else {
        tn++
        domainCounts[domain].tn++
      }
    }
  }

  const total = entries.length

  const { precision, recall, f1 } = computeMetricsFromCounts({
    tp,
    tn,
    fp,
    fn,
    indeterminate,
  })

  const indeterminateRate = total > 0 ? indeterminate / total : 0
  const falsePositiveRate =
    fp + tn > 0 ? fp / (fp + tn) : 0

  // Per-domain metrics
  const perDomainResults: Record<string, { precision: number; recall: number; f1: number }> = {}
  for (const [domain, counts] of Object.entries(domainCounts)) {
    perDomainResults[domain] = computeMetricsFromCounts(counts)
  }

  // Delta & pass determination
  let delta: number | undefined
  if (previousF1 !== undefined) {
    delta = f1 - previousF1
  }

  const thresholdMet = f1 >= config.threshold
  const regressionOk =
    previousF1 === undefined || delta === undefined || delta >= -config.regressionDelta
  const passed = thresholdMet && regressionOk

  return {
    benchmarkId: config.id,
    timestamp: new Date().toISOString(),
    totalSamples: total,
    truePositive: tp,
    trueNegative: tn,
    falsePositive: fp,
    falseNegative: fn,
    indeterminate,
    precision,
    recall,
    f1,
    indeterminateRate,
    falsePositiveRate,
    passed,
    perDomainResults,
    previousF1,
    delta,
  }
}