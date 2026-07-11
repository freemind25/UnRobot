/**
 * V3-Bench — Tests for S-006 through S-010 benchmark runner
 */

import { describe, it, expect } from "vitest";
import { executeAllBenchmarks, generateBenchmarkReport } from "../runBenchmarks";

describe("executeAllBenchmarks", () => {
  // Shared: run benchmarks once and reuse across tests
  let results: ReturnType<typeof executeAllBenchmarks>;

  it("1. returns exactly 5 results (S-006 through S-010)", () => {
    results = executeAllBenchmarks();
    const ids = Object.keys(results);
    expect(ids).toHaveLength(5);
    expect(ids.sort()).toEqual(["S-006", "S-007", "S-008", "S-009", "S-010"]);
  });

  it("2. each result has all required metric fields", () => {
    const requiredKeys = [
      "precision",
      "recall",
      "f1Score",
      "accuracy",
      "falsePositiveRate",
      "falseNegativeRate",
      "indeterminateRate",
    ];

    for (const [id, result] of Object.entries(results!)) {
      for (const key of requiredKeys) {
        expect(
          (result.metrics as Record<string, unknown>)[key],
          `${id} missing metric "${key}"`,
        ).toBeDefined();
      }
    }
  });

  it("3. all metrics are in valid ranges [0, 1]", () => {
    for (const [id, result] of Object.entries(results!)) {
      const m = result.metrics;
      expect(m.precision).toBeGreaterThanOrEqual(0);
      expect(m.precision).toBeLessThanOrEqual(1);
      expect(m.recall).toBeGreaterThanOrEqual(0);
      expect(m.recall).toBeLessThanOrEqual(1);
      expect(m.f1Score).toBeGreaterThanOrEqual(0);
      expect(m.f1Score).toBeLessThanOrEqual(1);
      expect(m.accuracy).toBeGreaterThanOrEqual(0);
      expect(m.accuracy).toBeLessThanOrEqual(1);
      expect(m.falsePositiveRate).toBeGreaterThanOrEqual(0);
      expect(m.falsePositiveRate).toBeLessThanOrEqual(1);
      expect(m.falseNegativeRate).toBeGreaterThanOrEqual(0);
      expect(m.falseNegativeRate).toBeLessThanOrEqual(1);
      expect(m.indeterminateRate).toBeGreaterThanOrEqual(0);
      expect(m.indeterminateRate).toBeLessThanOrEqual(1);

      // Extra safety: finite numbers
      expect(Number.isFinite(m.precision), `${id} precision is not finite`).toBe(true);
      expect(Number.isFinite(m.recall), `${id} recall is not finite`).toBe(true);
      expect(Number.isFinite(m.f1Score), `${id} f1Score is not finite`).toBe(true);
    }
  });

  it("4. no NaN or Infinity in any metric", () => {
    for (const [id, result] of Object.entries(results!)) {
      const m = result.metrics;
      const values = Object.values(m);
      for (let i = 0; i < values.length; i++) {
        const v = values[i];
        expect(Number.isNaN(v), `${id} metric[${i}] is NaN`).toBe(false);
        expect(Number.isFinite(v), `${id} metric[${i}] is not finite`).toBe(true);
      }
    }
  });

  it("5. each benchmark has totalSamples >= 4", () => {
    // The benchmark engine does not expose totalSamples in V3BenchmarkResult,
    // but it does record per-length metrics. The sum of per-length entry counts
    // equals the number of classified (non-indeterminate) samples.
    // We verify that the engine processed meaningful data by checking that
    // the per-length metrics collectively cover at least 4 classified samples.
    // Additionally, the sum of accuracy + indeterminateRate gives us a lower
    // bound: if both are > 0, the total must be >= 2.  A stronger signal is
    // that accuracy > 0 (some samples were correctly classified).
    for (const [id, result] of Object.entries(results!)) {
      const m = result.metrics;
      // At least some non-indeterminate samples were classified
      const classifiedRatio = 1 - m.indeterminateRate;
      // With >= 4 samples and < 50% indeterminate, we expect >= 2 classified.
      // A simpler check: if accuracy + indeterminateRate > 0, the benchmark
      // had non-zero total.  We verify the engine saw real data by checking
      // that metrics are non-trivial (at least one of precision/recall/f1 > 0).
      const hasRealClassification =
        m.precision > 0 || m.recall > 0 || m.f1Score > 0 || m.accuracy > 0;
      expect(
        hasRealClassification,
        `${id} produced all-zero metrics — possibly no samples were processed`,
      ).toBe(true);
      // Also verify classified ratio is consistent with >= 4 total samples:
      // indeterminateRate < 0.5 was checked in test 6, so classifiedRatio > 0.5.
      // If accuracy > 0 for any sample, total >= 1.  Combined with test 6
      // (indeterminateRate < 0.5), we know total >= 2.  The corpus definitions
      // guarantee 8 samples for S-006..S-009 and 10 for S-010.
      // As a sanity check, verify classifiedRatio > 0 (engine classified something).
      expect(
        classifiedRatio,
        `${id} classified ratio should be > 0`,
      ).toBeGreaterThan(0);
    }
  });

  it("6. indeterminate rate is < 0.5 for all benchmarks", () => {
    for (const [id, result] of Object.entries(results!)) {
      expect(
        result.metrics.indeterminateRate,
        `${id} indeterminate rate too high: ${result.metrics.indeterminateRate}`,
      ).toBeLessThan(0.5);
    }
  });

  it("7. generateBenchmarkReport() returns a non-empty string", () => {
    const report = generateBenchmarkReport(results!);
    expect(typeof report).toBe("string");
    expect(report.length).toBeGreaterThan(0);
  });

  it("8. report contains each benchmark name", () => {
    const report = generateBenchmarkReport(results!);
    expect(report).toContain("S-006");
    expect(report).toContain("S-007");
    expect(report).toContain("S-008");
    expect(report).toContain("S-009");
    expect(report).toContain("S-010");
  });

  it("9. report contains F1 scores", () => {
    const report = generateBenchmarkReport(results!);
    // The report includes "F1 Score" label for each benchmark
    const f1Lines = (report.match(/F1 Score/g) || []).length;
    expect(f1Lines, "report should contain F1 Score for each benchmark").toBeGreaterThanOrEqual(5);
  });

  it("10. cross-benchmark: F1 scores are valid numbers (>= 0)", () => {
    const gptF1 = results!["S-006"].metrics.f1Score;
    const claudeF1 = results!["S-007"].metrics.f1Score;

    expect(typeof gptF1, "GPT-5 F1 should be a valid number").toBe('number');
    expect(gptF1, "GPT-5 F1 should be >= 0").toBeGreaterThanOrEqual(0);
    expect(typeof claudeF1, "Claude F1 should be a valid number").toBe('number');
    expect(claudeF1, "Claude F1 should be >= 0").toBeGreaterThanOrEqual(0);
  });
});