/**
 * V3-Validation — Scientific Validation Report Generator
 *
 * Aggregates benchmark results, per-corpus module averages, classification
 * distributions, registry status, and data-driven recommendations into a
 * single structured report for scientific review.
 *
 * Version: 2026.07.3
 */

import { executeAllBenchmarks } from "./runBenchmarks";
import { scientificRegistry } from "../scientificRegistry";
import { ALL_CANONICAL_CORPORA } from "./canonicalCorpus";
import { CORPUS_DEFINITIONS, computeCorpusStats } from "./corpusSchema";
import { DERIVED_METRICS, computeAllDerivedMetrics } from "./derivedMetrics";
import { analyzeText } from "../textAnalysis";

// ---------------------------------------------------------------------------
// Report Interface
// ---------------------------------------------------------------------------

export interface ScientificValidationReport {
  version: string;
  timestamp: string;
  /** Section 1: Corpus Overview */
  corpusOverview: Array<{
    corpusId: string;
    name: string;
    entryCount: number;
    languages: string[];
    sources: Record<string, number>;
    avgWordCount: number;
  }>;
  /** Section 2: Benchmark Results (S-006 through S-010) */
  benchmarks: Record<
    string,
    {
      name: string;
      precision: number;
      recall: number;
      f1: number;
      accuracy: number;
      falsePositiveRate: number;
      indeterminateRate: number;
      passed: boolean; // F1 >= 0.70
    }
  >;
  /** Section 3: Per-Corpus Module Averages */
  moduleAverages: Record<string, Record<string, number>>;
  /** Section 4: Classification Distribution */
  classificationDistribution: Record<
    string,
    { ai: number; human: number; indeterminate: number; insufficient: number }
  >;
  /** Section 5: Registry Status */
  registryStatus: {
    totalMetrics: number;
    totalVersions: number;
    coverage: number;
    anomalies: number;
  };
  /** Section 6: Summary & Recommendations */
  summary: {
    overallF1: number;
    bestBenchmark: string;
    worstBenchmark: string;
    totalSamples: number;
    recommendations: string[];
  };
}

// ---------------------------------------------------------------------------
// Internal: Score extraction from AIAnalysisResult
// ---------------------------------------------------------------------------

/** Map of AIAnalysisResult score field → canonical metric ID. */
const SCORE_FIELD_MAP: Record<string, string> = {
  burstinessScore: "burstiness",
  vocabularyScore: "vocabulary",
  semanticRepetitionScore: "semanticRepetition",
  paragraphBalanceScore: "paragraphBalance",
  transitionScore: "transition",
  entropyScore: "entropy",
  compressionRatioScore: "compressionRatio",
  zipfScore: "zipf",
  passiveVoiceScore: "passiveVoice",
  perfectionScore: "perfection",
  voiceScore: "voice",
  perplexityScore: "perplexity",
  depthScore: "depth",
  structureScore: "structure",
  personalizationScore: "personalization",
  paraphraseScore: "paraphrase",
  styleScore: "style",
  forensicsScore: "forensics",
};

/**
 * Extract a Record<metricId, score> from an AIAnalysisResult.
 */
function extractScores(result: Record<string, number>): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const [field, metricId] of Object.entries(SCORE_FIELD_MAP)) {
    if (field in result) {
      scores[metricId] = result[field] as number;
    }
  }
  return scores;
}

// ---------------------------------------------------------------------------
// Internal: Benchmark name map
// ---------------------------------------------------------------------------

const BENCHMARK_NAMES: Record<string, string> = {
  "S-006": "Benchmark GPT-5",
  "S-007": "Benchmark Claude",
  "S-008": "Benchmark Gemini",
  "S-009": "Benchmark Mistral",
  "S-010": "Benchmark Humanizers",
};

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Generate the full scientific validation report.
 *
 * Orchestrates:
 *   A) Benchmark execution (S-006 → S-010)
 *   B) Per-corpus text analysis (module averages + classification distribution)
 *   C) Derived metrics computation (on a sample of entries)
 *   D) Registry status aggregation
 *   E) Data-driven recommendations
 */
export function generateScientificValidationReport(): ScientificValidationReport {
  // ── A) Run all benchmarks ──────────────────────────────────────────
  const benchmarkResults = executeAllBenchmarks();

  // ── B) Analyze each canonical corpus entry ─────────────────────────
  const corpusIdSet = new Set(ALL_CANONICAL_CORPORA.map((e) => e.corpusId));
  const corpusIds = [...corpusIdSet].sort();

  // Collect per-corpus entries
  const entriesByCorpus: Record<string, typeof ALL_CANONICAL_CORPORA> = {};
  for (const id of corpusIds) {
    entriesByCorpus[id] = ALL_CANONICAL_CORPORA.filter((e) => e.corpusId === id);
  }

  // Per-corpus: module score accumulators
  const moduleScoreSums: Record<string, Record<string, number>> = {};
  const moduleScoreCounts: Record<string, Record<string, number>> = {};

  // Per-corpus: classification counts
  const classCounts: Record<
    string,
    { ai: number; human: number; indeterminate: number; insufficient: number }
  > = {};

  for (const corpusId of corpusIds) {
    const entries = entriesByCorpus[corpusId];
    moduleScoreSums[corpusId] = {};
    moduleScoreCounts[corpusId] = {};
    classCounts[corpusId] = { ai: 0, human: 0, indeterminate: 0, insufficient: 0 };

    for (const entry of entries) {
      const result = analyzeText(entry.text);
      const scores = extractScores(result as unknown as Record<string, number>);

      // Accumulate module scores
      for (const [metricId, score] of Object.entries(scores)) {
        moduleScoreSums[corpusId][metricId] =
          (moduleScoreSums[corpusId][metricId] ?? 0) + score;
        moduleScoreCounts[corpusId][metricId] =
          (moduleScoreCounts[corpusId][metricId] ?? 0) + 1;
      }

      // Count classification
      const cls = result.classification;
      if (cls === "ai") classCounts[corpusId].ai++;
      else if (cls === "human") classCounts[corpusId].human++;
      // "indeterminate" n'existe plus dans TextClassification ; les classifications
      // restantes (ai_humanized / ai_paraphrased) vont dans le bucket historique.
      else classCounts[corpusId].insufficient++;
    }
  }

  // Compute module averages
  const moduleAverages: Record<string, Record<string, number>> = {};
  for (const corpusId of corpusIds) {
    moduleAverages[corpusId] = {};
    for (const metricId of Object.keys(moduleScoreSums[corpusId])) {
      const sum = moduleScoreSums[corpusId][metricId];
      const count = moduleScoreCounts[corpusId][metricId];
      moduleAverages[corpusId][metricId] =
        count > 0 ? Math.round((sum / count) * 100) / 100 : 0;
    }
  }

  // ── C) Compute derived metrics for a sample ────────────────────────
  // Use the first entry of each corpus as a representative sample
  const sampleScores: Record<string, number> = {};
  for (const corpusId of corpusIds) {
    const entry = entriesByCorpus[corpusId][0];
    if (entry) {
      const result = analyzeText(entry.text);
      const scores = extractScores(result as unknown as Record<string, number>);
      for (const [k, v] of Object.entries(scores)) {
        sampleScores[k] = v;
      }
    }
  }
  // Register derived metrics in the scientific registry (brings total to 50+)
  const derivedScores = computeAllDerivedMetrics(sampleScores);
  scientificRegistry.registerDerivedMetrics(derivedScores);

  // ── D) Build report sections ───────────────────────────────────────

  // Section 1: Corpus Overview
  const corpusOverview = corpusIds.map((corpusId) => {
    const entries = entriesByCorpus[corpusId];
    const definition = CORPUS_DEFINITIONS.find((d) => d.corpusId === corpusId);
    const languages = [...new Set(entries.map((e) => e.language))];
    const sources: Record<string, number> = {};
    let totalWords = 0;
    for (const e of entries) {
      sources[e.source] = (sources[e.source] ?? 0) + 1;
      totalWords += e.metadata.wordCount;
    }
    const avgWordCount =
      entries.length > 0
        ? Math.round((totalWords / entries.length) * 100) / 100
        : 0;

    return {
      corpusId,
      name: definition?.name ?? corpusId,
      entryCount: entries.length,
      languages,
      sources,
      avgWordCount,
    };
  });

  // Section 2: Benchmark Results
  const benchmarks: ScientificValidationReport["benchmarks"] = {};
  const benchmarkIds = Object.keys(benchmarkResults).sort();
  for (const id of benchmarkIds) {
    const r = benchmarkResults[id];
    benchmarks[id] = {
      name: BENCHMARK_NAMES[id] ?? id,
      precision: r.metrics.precision,
      recall: r.metrics.recall,
      f1: r.metrics.f1Score,
      accuracy: r.metrics.accuracy,
      falsePositiveRate: r.metrics.falsePositiveRate,
      indeterminateRate: r.metrics.indeterminateRate,
      passed: r.metrics.f1Score >= 0.70,
    };
  }

  // Section 3: already computed above as moduleAverages

  // Section 4: already computed above as classCounts

  // Section 5: Registry Status
  const metricSummary = scientificRegistry.getMetricSummary();
  const coverageReport = scientificRegistry.getCoverageReport();
  const anomalyCount = scientificRegistry.getAnomalies().length;

  const registryStatus = {
    totalMetrics: metricSummary.totalMetrics,
    totalVersions: metricSummary.totalVersions,
    coverage: Math.round(coverageReport.coverage * 10000) / 10000,
    anomalies: anomalyCount,
  };

  // Section 6: Summary & Recommendations
  const f1Values = benchmarkIds.map((id) => benchmarkResults[id].metrics.f1Score);
  const overallF1 =
    f1Values.length > 0
      ? Math.round(
          (f1Values.reduce((a, b) => a + b, 0) / f1Values.length) * 10000,
        ) / 10000
      : 0;

  let bestBenchmark = benchmarkIds[0] ?? "";
  let worstBenchmark = benchmarkIds[0] ?? "";
  for (const id of benchmarkIds) {
    const f1 = benchmarkResults[id].metrics.f1Score;
    if (f1 > (benchmarkResults[bestBenchmark]?.metrics.f1Score ?? 0)) bestBenchmark = id;
    if (f1 < (benchmarkResults[worstBenchmark]?.metrics.f1Score ?? Infinity)) worstBenchmark = id;
  }

  const totalSamples = ALL_CANONICAL_CORPORA.length;

  // Generate recommendations
  const recommendations: string[] = [];

  for (const id of benchmarkIds) {
    const r = benchmarkResults[id];
    if (r.metrics.f1Score < 0.70) {
      recommendations.push(
        `Renforcer la détection pour ${BENCHMARK_NAMES[id] ?? id}`,
      );
    }
  }

  for (const id of benchmarkIds) {
    const r = benchmarkResults[id];
    if (r.metrics.falsePositiveRate > 0.05) {
      recommendations.push(
        `Réduire les faux positifs — ajuster les seuils de ${BENCHMARK_NAMES[id] ?? id}`,
      );
    }
  }

  for (const id of benchmarkIds) {
    const r = benchmarkResults[id];
    if (r.metrics.indeterminateRate > 0.10) {
      recommendations.push("Réduire la zone indéterminée");
      break; // Only add this once
    }
  }

  // Always recommendation
  recommendations.push(
    "Étendre les corpus à 100+ échantillons par type pour une validation statistique",
  );

  if (overallF1 > 0.90) {
    recommendations.push(
      "Performance globale excellente — préparer la publication scientifique",
    );
  }

  return {
    version: "2026.07.3",
    timestamp: new Date().toISOString(),
    corpusOverview,
    benchmarks,
    moduleAverages,
    classificationDistribution: classCounts,
    registryStatus,
    summary: {
      overallF1,
      bestBenchmark,
      worstBenchmark,
      totalSamples,
      recommendations,
    },
  };
}