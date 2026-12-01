/**
 * Calibration Engine — Unit Tests
 *
 * 20+ tests covering computeDistribution, computeSeparation,
 * findOptimalThreshold, runCalibration, and generateThresholdOverrides.
 */

import { describe, it, expect } from 'vitest';
import {
  computeDistribution,
  computeSeparation,
  findOptimalThreshold,
  runCalibration,
  generateThresholdOverrides,
  type CalibrationSample,
  type MetricDistribution,
} from '@/lib/observatory/calibrationEngine';

// ── Helpers ────────────────────────────────────────────────────────

/** Generates a normal-ish distribution using Box-Muller. */
// Deterministic PRNG (mulberry32) so results do not depend on global Math.random state/order.
function makeRng(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = t;
    r = Math.imul(r ^ (r >>> 15), r | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(mean: number, stdDev: number, n: number): number[] {
  const rng = makeRng(0x9e3779b9);
  const values: number[] = [];
  for (let i = 0; i < n; i++) {
    const u1 = Math.max(rng(), 1e-12);
    const u2 = rng();
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    values.push(mean + stdDev * z);
  }
  return values;
}

/** Creates synthetic calibration samples. */
function makeSamples(
  aiScores: Record<string, number[]>,
  humanScores: Record<string, number[]>,
): CalibrationSample[] {
  const samples: CalibrationSample[] = [];
  const metricIds = Object.keys(aiScores);
  const aiCount = Object.values(aiScores)[0]?.length ?? 0;
  const humanCount = Object.values(humanScores)[0]?.length ?? 0;

  for (let i = 0; i < aiCount; i++) {
    const scores: Record<string, number> = {};
    for (const m of metricIds) {
      scores[m] = aiScores[m]![i] ?? 0;
    }
    samples.push({ text: `ai-${i}`, label: 'ai', metricScores: scores });
  }

  for (let i = 0; i < humanCount; i++) {
    const scores: Record<string, number> = {};
    for (const m of metricIds) {
      scores[m] = humanScores[m]![i] ?? 0;
    }
    samples.push({ text: `human-${i}`, label: 'human', metricScores: scores });
  }

  return samples;
}

// ── computeDistribution ─────────────────────────────────────────────

describe('computeDistribution', () => {
  it('returns zeros for empty array', () => {
    const dist = computeDistribution([]);
    expect(dist).toEqual({
      mean: 0, stdDev: 0, p25: 0, p50: 0, p75: 0, p95: 0, min: 0, max: 0,
    });
  });

  it('handles a single value', () => {
    const dist = computeDistribution([42]);
    expect(dist.mean).toBe(42);
    expect(dist.stdDev).toBe(0);
    expect(dist.p25).toBe(42);
    expect(dist.p50).toBe(42);
    expect(dist.p75).toBe(42);
    expect(dist.p95).toBe(42);
    expect(dist.min).toBe(42);
    expect(dist.max).toBe(42);
  });

  it('handles two values', () => {
    const dist = computeDistribution([10, 30]);
    expect(dist.mean).toBe(20);
    expect(dist.min).toBe(10);
    expect(dist.max).toBe(30);
    expect(dist.stdDev).toBeCloseTo(10, 0);
  });

  it('computes correct statistics for uniform distribution', () => {
    // Uniform [0, 10]: mean=4.5, stdDev≈2.87
    const values = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    const dist = computeDistribution(values);
    expect(dist.mean).toBeCloseTo(4.5, 1);
    expect(dist.stdDev).toBeCloseTo(2.87, 1);
    expect(dist.min).toBe(0);
    expect(dist.max).toBe(9);
  });

  it('computes correct percentiles for sorted data', () => {
    const values = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
    const dist = computeDistribution(values);
    expect(dist.p50).toBeCloseTo(55, 0);
    expect(dist.min).toBe(10);
    expect(dist.max).toBe(100);
  });

  it('handles skewed data (right-skewed)', () => {
    // Most values low, a few high
    const values = [1, 1, 1, 1, 1, 2, 2, 3, 5, 100];
    const dist = computeDistribution(values);
    expect(dist.p50).toBeLessThan(dist.mean); // Median < mean for right skew
    expect(dist.min).toBe(1);
    expect(dist.max).toBe(100);
  });

  it('rounds values to 2 decimal places', () => {
    const dist = computeDistribution([1, 2, 3]);
    // 1/3 = 0.333..., mean = 2, stdDev involves irrational numbers
    const decimals = (v: number) => {
      const s = String(v);
      const dot = s.indexOf('.');
      return dot === -1 ? 0 : s.length - dot - 1;
    };
    expect(decimals(dist.mean)).toBeLessThanOrEqual(2);
    expect(decimals(dist.stdDev)).toBeLessThanOrEqual(2);
  });

  it('all values equal gives stdDev = 0', () => {
    const dist = computeDistribution([5, 5, 5, 5, 5]);
    expect(dist.stdDev).toBe(0);
    expect(dist.mean).toBe(5);
  });
});

// ── computeSeparation ──────────────────────────────────────────────

describe('computeSeparation', () => {
  it('returns 0 for identical distributions', () => {
    const dist: MetricDistribution = { mean: 50, stdDev: 10, p25: 40, p50: 50, p75: 60, p95: 70, min: 20, max: 80 };
    expect(computeSeparation(dist, dist)).toBe(0);
  });

  it('returns 0 when both distributions have stdDev = 0', () => {
    const a: MetricDistribution = { mean: 80, stdDev: 0, p25: 80, p50: 80, p75: 80, p95: 80, min: 80, max: 80 };
    const b: MetricDistribution = { mean: 20, stdDev: 0, p25: 20, p50: 20, p75: 20, p95: 20, min: 20, max: 20 };
    expect(computeSeparation(a, b)).toBe(0);
  });

  it('returns high value for well-separated distributions', () => {
    // Cohen's d = |80 - 20| / sqrt((10^2 + 10^2)/2) = 60 / 10 = 6 → min(1, 6/3) = 1
    const ai: MetricDistribution = { mean: 80, stdDev: 10, p25: 72, p50: 80, p75: 88, p95: 96, min: 50, max: 100 };
    const human: MetricDistribution = { mean: 20, stdDev: 10, p25: 12, p50: 20, p75: 28, p95: 36, min: 0, max: 50 };
    expect(computeSeparation(ai, human)).toBe(1);
  });

  it('returns intermediate value for partially overlapping distributions', () => {
    // Cohen's d = |60 - 40| / sqrt((10^2 + 10^2)/2) = 20 / 10 = 2 → min(1, 2/3) ≈ 0.667
    const ai: MetricDistribution = { mean: 60, stdDev: 10, p25: 52, p50: 60, p75: 68, p95: 76, min: 30, max: 90 };
    const human: MetricDistribution = { mean: 40, stdDev: 10, p25: 32, p50: 40, p75: 48, p95: 56, min: 10, max: 70 };
    const sep = computeSeparation(ai, human);
    expect(sep).toBeGreaterThan(0);
    expect(sep).toBeLessThan(1);
    expect(sep).toBeCloseTo(0.667, 2);
  });

  it('returns value close to 0 for nearly identical means', () => {
    const ai: MetricDistribution = { mean: 50, stdDev: 10, p25: 42, p50: 50, p75: 58, p95: 66, min: 20, max: 80 };
    const human: MetricDistribution = { mean: 51, stdDev: 10, p25: 43, p50: 51, p75: 59, p95: 67, min: 21, max: 81 };
    expect(computeSeparation(ai, human)).toBeLessThan(0.1);
  });

  it('is capped at 1.0', () => {
    const ai: MetricDistribution = { mean: 100, stdDev: 5, p25: 96, p50: 100, p75: 100, p95: 100, min: 80, max: 100 };
    const human: MetricDistribution = { mean: 0, stdDev: 5, p25: 0, p50: 0, p75: 4, p95: 8, min: 0, max: 20 };
    // d = 100 / sqrt(25) = 100/5 = 20 → min(1, 20/3) = 1
    expect(computeSeparation(ai, human)).toBe(1);
  });
});

// ── findOptimalThreshold ───────────────────────────────────────────

describe('findOptimalThreshold', () => {
  it('finds perfect threshold for perfectly separated data', () => {
    const aiScores = [80, 85, 90, 82, 88];
    const humanScores = [10, 15, 20, 12, 18];
    const result = findOptimalThreshold(aiScores, humanScores);
    expect(result.f1).toBeCloseTo(1, 1);
    expect(result.precision).toBeCloseTo(1, 1);
    expect(result.recall).toBeCloseTo(1, 1);
    expect(result.threshold).toBeGreaterThanOrEqual(20);
    expect(result.threshold).toBeLessThanOrEqual(80);
  });

  it('returns low F1 for completely overlapping data', () => {
    const scores = [50, 50, 50, 50, 50];
    const result = findOptimalThreshold(scores, scores);
    // With identical scores, every threshold gives either all TP+FN or all FP
    expect(result.f1).toBeLessThan(1);
  });

  it('threshold is between 0 and 100', () => {
    const aiScores = gaussian(70, 15, 50).map(v => Math.max(0, Math.min(100, v)));
    const humanScores = gaussian(30, 15, 50).map(v => Math.max(0, Math.min(100, v)));
    const result = findOptimalThreshold(aiScores, humanScores);
    expect(result.threshold).toBeGreaterThanOrEqual(0);
    expect(result.threshold).toBeLessThanOrEqual(100);
  });

  it('precision and recall are between 0 and 1', () => {
    const aiScores = gaussian(65, 12, 30).map(v => Math.max(0, Math.min(100, v)));
    const humanScores = gaussian(35, 12, 30).map(v => Math.max(0, Math.min(100, v)));
    const result = findOptimalThreshold(aiScores, humanScores);
    expect(result.precision).toBeGreaterThanOrEqual(0);
    expect(result.precision).toBeLessThanOrEqual(1);
    expect(result.recall).toBeGreaterThanOrEqual(0);
    expect(result.recall).toBeLessThanOrEqual(1);
  });

  it('handles edge case: all AI scores = 0, all human scores = 0', () => {
    const scores = [0, 0, 0, 0, 0];
    const result = findOptimalThreshold(scores, scores);
    // Everything is at 0 — threshold at 0 means TP = all AI, FP = all human
    expect(result.f1).toBeGreaterThanOrEqual(0);
  });

  it('handles edge case: all AI scores = 100, all human = 0', () => {
    const aiScores = [100, 100, 100, 100, 100];
    const humanScores = [0, 0, 0, 0, 0];
    const result = findOptimalThreshold(aiScores, humanScores);
    expect(result.f1).toBeCloseTo(1, 1);
    expect(result.precision).toBeCloseTo(1, 1);
    expect(result.recall).toBeCloseTo(1, 1);
  });

  it('handles single-element arrays', () => {
    const result = findOptimalThreshold([80], [20]);
    expect(result.f1).toBeCloseTo(1, 1);
  });
});

// ── runCalibration ─────────────────────────────────────────────────

describe('runCalibration', () => {
  it('returns a valid report structure', () => {
    const samples = makeSamples(
      { burstiness: gaussian(75, 10, 20) },
      { burstiness: gaussian(25, 10, 20) },
    );
    const report = runCalibration(samples);

    expect(report.timestamp).toBeDefined();
    expect(report.sampleCount).toBe(40);
    expect(report.aiSampleCount).toBe(20);
    expect(report.humanSampleCount).toBe(20);
    expect(Array.isArray(report.metrics)).toBe(true);
    expect(Array.isArray(report.recommendations)).toBe(true);
    expect(typeof report.globalF1).toBe('number');
  });

  it('skips metrics with fewer than 5 samples per group', () => {
    const samples: CalibrationSample[] = [
      { text: 'ai-1', label: 'ai', metricScores: { burstiness: 80 } },
      { text: 'ai-2', label: 'ai', metricScores: { burstiness: 85 } },
      { text: 'ai-3', label: 'ai', metricScores: { burstiness: 82 } },
      { text: 'human-1', label: 'human', metricScores: { burstiness: 20 } },
      { text: 'human-2', label: 'human', metricScores: { burstiness: 25 } },
      { text: 'human-3', label: 'human', metricScores: { burstiness: 22 } },
    ];
    const report = runCalibration(samples);
    expect(report.metrics).toHaveLength(0);
  });

  it('calibrates multiple metrics', () => {
    const samples = makeSamples(
      {
        burstiness: gaussian(75, 10, 20),
        vocabulary: gaussian(60, 12, 20),
      },
      {
        burstiness: gaussian(25, 10, 20),
        vocabulary: gaussian(20, 10, 20),
      },
    );
    const report = runCalibration(samples);
    expect(report.metrics.length).toBe(2);
    const ids = report.metrics.map(m => m.metricId);
    expect(ids).toContain('burstiness');
    expect(ids).toContain('vocabulary');
  });

  it('sorts metrics by separation quality descending', () => {
    const samples = makeSamples(
      {
        highSep: gaussian(90, 5, 20),   // Very separated
        lowSep: gaussian(52, 15, 20),    // Barely separated
      },
      {
        highSep: gaussian(10, 5, 20),
        lowSep: gaussian(48, 15, 20),
      },
    );
    const report = runCalibration(samples);
    expect(report.metrics.length).toBe(2);
    expect(report.metrics[0]!.separationQuality).toBeGreaterThanOrEqual(
      report.metrics[1]!.separationQuality
    );
  });

  it('includes current and recommended thresholds', () => {
    const samples = makeSamples(
      { burstiness: gaussian(75, 10, 20) },
      { burstiness: gaussian(25, 10, 20) },
    );
    const report = runCalibration(samples);
    const metric = report.metrics.find(m => m.metricId === 'burstiness');
    expect(metric).toBeDefined();
    expect(metric!.recommendedThresholds).toHaveProperty('optThreshold');
    expect(metric!.recommendedThresholds).toHaveProperty('aiMean');
    expect(metric!.recommendedThresholds).toHaveProperty('humanMean');
  });

  it('includes current distribution from causalExplainer for known metrics', () => {
    const samples = makeSamples(
      { burstiness: gaussian(75, 10, 20) },
      { burstiness: gaussian(25, 10, 20) },
    );
    const report = runCalibration(samples);
    const metric = report.metrics.find(m => m.metricId === 'burstiness');
    expect(metric).toBeDefined();
    // Current distribution comes from AI_DISTRIBUTIONS.burstiness
    expect(metric!.currentDistribution.mean).toBe(78);
  });

  it('generates low-separation recommendations', () => {
    const samples = makeSamples(
      { lowSep: gaussian(50, 20, 20) },
      { lowSep: gaussian(50, 20, 20) },
    );
    const report = runCalibration(samples);
    const hasLowSepWarning = report.recommendations.some(r => r.includes('faible'));
    expect(hasLowSepWarning).toBe(true);
  });

  it('generates high-separation recommendations', () => {
    const samples = makeSamples(
      { highSep: gaussian(90, 5, 20) },
      { highSep: gaussian(10, 5, 20) },
    );
    const report = runCalibration(samples);
    const hasHighSepPraise = report.recommendations.some(r => r.includes('excellente'));
    expect(hasHighSepPraise).toBe(true);
  });

  it('handles empty samples array', () => {
    const report = runCalibration([]);
    expect(report.sampleCount).toBe(0);
    expect(report.aiSampleCount).toBe(0);
    expect(report.humanSampleCount).toBe(0);
    expect(report.metrics).toHaveLength(0);
    expect(report.recommendations).toHaveLength(0);
  });

  it('computed distribution has valid min/max', () => {
    const samples = makeSamples(
      { burstiness: [10, 30, 50, 70, 90, 15, 35, 55, 75, 95] },
      { burstiness: [5, 15, 25, 35, 45, 8, 18, 28, 38, 48] },
    );
    const report = runCalibration(samples);
    const metric = report.metrics.find(m => m.metricId === 'burstiness');
    expect(metric!.computedDistribution.min).toBeLessThanOrEqual(metric!.computedDistribution.max);
  });
});

// ── generateThresholdOverrides ─────────────────────────────────────

describe('generateThresholdOverrides', () => {
  it('returns overrides for metrics with separation > 0.5', () => {
    const samples = makeSamples(
      { highSep: gaussian(90, 5, 20) },
      { highSep: gaussian(10, 5, 20) },
    );
    const report = runCalibration(samples);
    const overrides = generateThresholdOverrides(report);

    expect(Object.keys(overrides)).toContain('highSep');
    expect(overrides['highSep']).toHaveProperty('calibratedOptimal');
    expect(overrides['highSep']).toHaveProperty('aiMean');
  });

  it('excludes metrics with separation <= 0.5', () => {
    const samples = makeSamples(
      { lowSep: gaussian(50, 20, 20) },
      { lowSep: gaussian(50, 20, 20) },
    );
    const report = runCalibration(samples);
    const overrides = generateThresholdOverrides(report);
    expect(Object.keys(overrides)).not.toContain('lowSep');
  });

  it('returns empty object for report with no metrics', () => {
    const report = runCalibration([]);
    const overrides = generateThresholdOverrides(report);
    expect(overrides).toEqual({});
  });

  it('override values are finite numbers', () => {
    const samples = makeSamples(
      { burstiness: gaussian(75, 10, 30) },
      { burstiness: gaussian(25, 10, 30) },
    );
    const report = runCalibration(samples);
    const overrides = generateThresholdOverrides(report);

    for (const [metricId, vals] of Object.entries(overrides)) {
      for (const [key, val] of Object.entries(vals)) {
        expect(Number.isFinite(val), `${metricId}.${key} should be finite`).toBe(true);
      }
    }
  });
});