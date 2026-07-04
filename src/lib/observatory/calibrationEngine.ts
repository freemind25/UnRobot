/**
 * Observatory — Calibration Pipeline Infrastructure
 *
 * Provides tools for calibrating detection thresholds and reference
 * distributions against real corpus data.
 *
 * This module is self-contained and ready to consume CorpusEntry[]
 * from the Observatory corpus system when real data is available.
 */

import { knowledge } from '@/lib/knowledge/registry';
import { AI_DISTRIBUTIONS, HUMAN_DISTRIBUTIONS } from '@/lib/causalExplainer';

// ── Types ───────────────────────────────────────────────────────────

export interface CalibrationSample {
  text: string;
  label: 'ai' | 'human';
  llmModel?: string;
  domain?: string;
  metricScores: Record<string, number>;
}

export interface MetricCalibrationResult {
  metricId: string;
  label: string;
  /** Current (hardcoded) threshold values. */
  currentThresholds: Record<string, number>;
  /** Recommended threshold values based on data. */
  recommendedThresholds: Record<string, number>;
  /** Reference distribution computed from data (AI group). */
  computedDistribution: MetricDistribution;
  /** Current (hardcoded) reference distribution (AI group). */
  currentDistribution: MetricDistribution;
  /** Separation quality: how well AI vs Human distributions separate (0-1, 1=perfect). */
  separationQuality: number;
  /** Optimal threshold that maximizes F1 for this metric alone. */
  optimalThreshold: number;
  /** F1 score at optimal threshold. */
  optimalF1: number;
}

export interface CalibrationReport {
  timestamp: string;
  sampleCount: number;
  aiSampleCount: number;
  humanSampleCount: number;
  metrics: MetricCalibrationResult[];
  globalF1: number;
  recommendations: string[];
}

/** Descriptive statistics for a metric's value distribution. */
export interface MetricDistribution {
  mean: number;
  stdDev: number;
  p25: number;
  p50: number;
  p75: number;
  p95: number;
  min: number;
  max: number;
}

// ── Core Functions ──────────────────────────────────────────────────

/**
 * Computes descriptive statistics from an array of numbers.
 */
export function computeDistribution(values: number[]): MetricDistribution {
  if (values.length === 0) {
    return { mean: 0, stdDev: 0, p25: 0, p50: 0, p75: 0, p95: 0, min: 0, max: 0 };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const mean = sorted.reduce((a, b) => a + b, 0) / n;
  const variance = sorted.reduce((sum, v) => sum + (v - mean) ** 2, 0) / n;
  const stdDev = Math.sqrt(variance);

  const percentile = (p: number) => {
    const idx = (p / 100) * (n - 1);
    const lo = Math.floor(idx);
    const hi = Math.ceil(idx);
    return lo === hi ? sorted[lo]! : sorted[lo]! * (hi - idx) + sorted[hi]! * (idx - lo);
  };

  return {
    mean: Math.round(mean * 100) / 100,
    stdDev: Math.round(stdDev * 100) / 100,
    p25: Math.round(percentile(25) * 100) / 100,
    p50: Math.round(percentile(50) * 100) / 100,
    p75: Math.round(percentile(75) * 100) / 100,
    p95: Math.round(percentile(95) * 100) / 100,
    min: sorted[0]!,
    max: sorted[n - 1]!,
  };
}

/**
 * Measures how well two distributions separate using Cohen's d effect size.
 * Returns a value between 0 and 1 (1 = perfect separation).
 */
export function computeSeparation(aiDist: MetricDistribution, humanDist: MetricDistribution): number {
  const pooledStdDev = Math.sqrt(
    (aiDist.stdDev ** 2 + humanDist.stdDev ** 2) / 2
  );
  if (pooledStdDev === 0) return 0;
  const cohensD = Math.abs(aiDist.mean - humanDist.mean) / pooledStdDev;
  // Normalize to 0-1 (d > 3 is essentially perfect separation)
  return Math.min(1, cohensD / 3);
}

/**
 * Finds the optimal binary threshold for a single metric that maximizes F1.
 * Tests thresholds from 0 to 100 in steps of 1.
 */
export function findOptimalThreshold(
  aiScores: number[],
  humanScores: number[],
): { threshold: number; f1: number; precision: number; recall: number } {
  let bestThreshold = 50;
  let bestF1 = 0;
  let bestPrecision = 0;
  let bestRecall = 0;

  for (let t = 0; t <= 100; t++) {
    let tp = 0, fp = 0, fn = 0;
    for (const s of aiScores) { if (s >= t) tp++; else fn++; }
    for (const s of humanScores) { if (s >= t) fp++; }

    const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
    const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
    const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

    if (f1 > bestF1) {
      bestF1 = f1;
      bestThreshold = t;
      bestPrecision = precision;
      bestRecall = recall;
    }
  }

  return { threshold: bestThreshold, f1: bestF1, precision: bestPrecision, recall: bestRecall };
}

/**
 * Runs the full calibration pipeline on a set of scored samples.
 *
 * For each metric:
 * 1. Computes AI vs Human distributions from real data
 * 2. Finds optimal threshold
 * 3. Compares with current hardcoded values
 * 4. Generates recommendations
 */
export function runCalibration(samples: CalibrationSample[]): CalibrationReport {
  const aiSamples = samples.filter(s => s.label === 'ai');
  const humanSamples = samples.filter(s => s.label === 'human');

  // Collect all metric IDs
  const metricIds = new Set<string>();
  for (const s of samples) {
    for (const key of Object.keys(s.metricScores)) {
      metricIds.add(key);
    }
  }

  const results: MetricCalibrationResult[] = [];
  const recommendations: string[] = [];

  for (const metricId of metricIds) {
    const aiScores = aiSamples.map(s => s.metricScores[metricId]).filter((v): v is number => v !== undefined);
    const humanScores = humanSamples.map(s => s.metricScores[metricId]).filter((v): v is number => v !== undefined);

    if (aiScores.length < 5 || humanScores.length < 5) continue;

    const aiDist = computeDistribution(aiScores);
    const humanDist = computeDistribution(humanScores);
    const separation = computeSeparation(aiDist, humanDist);
    const { threshold: optThreshold, f1: optF1 } = findOptimalThreshold(aiScores, humanScores);

    // Get current thresholds from knowledge registry
    let currentThresholds: Record<string, number> = {};
    try {
      const config = knowledge.metric(metricId);
      currentThresholds = config.thresholds ?? {};
    } catch { /* metric not in registry */ }

    // Generate recommended thresholds based on data
    const recommendedThresholds: Record<string, number> = {
      optThreshold,
      aiMean: aiDist.mean,
      humanMean: humanDist.mean,
    };

    // Compare with current distributions from causalExplainer
    const currentDistribution = getCurrentDistribution(metricId);

    results.push({
      metricId,
      label: getLabel(metricId),
      currentThresholds,
      recommendedThresholds,
      computedDistribution: aiDist,
      currentDistribution,
      separationQuality: Math.round(separation * 1000) / 1000,
      optimalThreshold: optThreshold,
      optimalF1: Math.round(optF1 * 1000) / 1000,
    });

    // Generate recommendations
    if (separation < 0.3) {
      recommendations.push(
        `\u26A0\uFE0F ${getLabel(metricId)}: faible s\u00E9paration IA/Humain (d=${separation.toFixed(2)}). Cette m\u00E9trique apporte peu de signal discriminant.`
      );
    }
    if (separation > 0.8) {
      recommendations.push(
        `\u2705 ${getLabel(metricId)}: excellente s\u00E9paration (d=${separation.toFixed(2)}). M\u00E9trique tr\u00E8s discriminante.`
      );
    }
  }

  // Sort by separation quality descending
  results.sort((a, b) => b.separationQuality - a.separationQuality);

  return {
    timestamp: new Date().toISOString(),
    sampleCount: samples.length,
    aiSampleCount: aiSamples.length,
    humanSampleCount: humanSamples.length,
    metrics: results,
    globalF1: 0, // Would need full pipeline run
    recommendations,
  };
}

/**
 * Generates threshold override suggestions that can be applied to the LIC.
 * Returns a partial MetricConfig-like object for each metric.
 */
export function generateThresholdOverrides(report: CalibrationReport): Record<string, Record<string, number>> {
  const overrides: Record<string, Record<string, number>> = {};
  for (const m of report.metrics) {
    if (m.separationQuality > 0.5 && m.optimalThreshold > 0) {
      overrides[m.metricId] = {
        calibratedOptimal: m.optimalThreshold,
        aiMean: m.computedDistribution.mean,
      };
    }
  }
  return overrides;
}

// ── Helpers ─────────────────────────────────────────────────────────

function getLabel(metricId: string): string {
  try { return knowledge.metric(metricId).label; } catch { return metricId; }
}

function getCurrentDistribution(metricId: string): MetricDistribution {
  const aiDist = AI_DISTRIBUTIONS[metricId];
  if (aiDist) {
    return {
      mean: aiDist.mean,
      stdDev: aiDist.stdDev,
      p25: aiDist.p25,
      p50: aiDist.p50,
      p75: aiDist.p75,
      p95: aiDist.p95,
      min: 0,
      max: 100,
    };
  }
  return { mean: 50, stdDev: 20, p25: 30, p50: 50, p75: 70, p95: 90, min: 0, max: 100 };
}