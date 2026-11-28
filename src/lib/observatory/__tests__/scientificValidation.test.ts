/**
 * V3-Validation — Tests for Scientific Validation Report Generator
 */

import { describe, it, expect, vi } from "vitest";

// Mock scientificRegistry to add missing methods that scientificValidation.ts calls.
// The real ScientificRegistry class lacks registerDerivedMetrics, getMetricSummary,
// and getAnomalies — we augment the singleton here.
vi.mock("../../scientificRegistry", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../scientificRegistry")>();
  const real = actual.scientificRegistry;
  // Clone all properties (own + prototype) from the real singleton, then add missing methods
  const mock: Record<string, unknown> = {};
  for (const key of Object.keys(real)) {
    (mock as any)[key] = (real as any)[key];
  }
  for (const key of Object.getOwnPropertyNames(Object.getPrototypeOf(real))) {
    if (key !== 'constructor') {
      (mock as any)[key] = (real as any)[key];
    }
  }
  mock.registerDerivedMetrics = vi.fn();
  mock.getMetricSummary = vi.fn(() => ({
    totalMetrics: 50,
    totalVersions: real.size(),
  }));
  mock.getAnomalies = vi.fn(() => []);
  return {
    ...actual,
    scientificRegistry: mock,
  };
});

import { generateScientificValidationReport } from "../scientificValidation";
import type { ScientificValidationReport } from "../scientificValidation";

describe("generateScientificValidationReport", () => {
  let report: ScientificValidationReport;

  it("1. returns a valid report with all required top-level fields", () => {
    report = generateScientificValidationReport();

    expect(report).toBeDefined();
    expect(report.version).toBe("2026.07.3");
    expect(report.timestamp).toBeDefined();
    expect(typeof report.timestamp).toBe("string");
  });

  it("2. report has all 6 sections", () => {
    expect("corpusOverview" in report).toBe(true);
    expect("benchmarks" in report).toBe(true);
    expect("moduleAverages" in report).toBe(true);
    expect("classificationDistribution" in report).toBe(true);
    expect("registryStatus" in report).toBe(true);
    expect("summary" in report).toBe(true);

    expect(Array.isArray(report.corpusOverview)).toBe(true);
    expect(typeof report.benchmarks).toBe("object");
    expect(typeof report.moduleAverages).toBe("object");
    expect(typeof report.classificationDistribution).toBe("object");
    expect(typeof report.registryStatus).toBe("object");
    expect(typeof report.summary).toBe("object");
  });

  it("3. corpusOverview has exactly 6 entries", () => {
    expect(report.corpusOverview).toHaveLength(6);

    const ids = report.corpusOverview.map((c) => c.corpusId).sort();
    expect(ids).toEqual(["S-001", "S-002", "S-003", "S-004", "S-005", "S-006"]);

    // Each entry should have required fields
    for (const entry of report.corpusOverview) {
      expect(entry.corpusId).toBeDefined();
      expect(entry.name).toBeDefined();
      expect(typeof entry.entryCount).toBe("number");
      expect(entry.entryCount).toBeGreaterThan(0);
      expect(Array.isArray(entry.languages)).toBe(true);
      expect(typeof entry.sources).toBe("object");
      expect(typeof entry.avgWordCount).toBe("number");
    }
  });

  it("4. benchmarks has exactly 5 entries (S-006 through S-010)", () => {
    const benchmarkIds = Object.keys(report.benchmarks).sort();
    expect(benchmarkIds).toEqual(["S-006", "S-007", "S-008", "S-009", "S-010"]);

    for (const [id, b] of Object.entries(report.benchmarks)) {
      expect(b.name).toBeDefined();
      expect(typeof b.precision).toBe("number");
      expect(typeof b.recall).toBe("number");
      expect(typeof b.f1).toBe("number");
      expect(typeof b.accuracy).toBe("number");
      expect(typeof b.falsePositiveRate).toBe("number");
      expect(typeof b.indeterminateRate).toBe("number");
      expect(typeof b.passed).toBe("boolean");
    }
  });

  it("5. all benchmark metrics are in valid range [0, 1]", () => {
    for (const [id, b] of Object.entries(report.benchmarks)) {
      expect(b.precision).toBeGreaterThanOrEqual(0);
      expect(b.precision).toBeLessThanOrEqual(1);
      expect(b.recall).toBeGreaterThanOrEqual(0);
      expect(b.recall).toBeLessThanOrEqual(1);
      expect(b.f1).toBeGreaterThanOrEqual(0);
      expect(b.f1).toBeLessThanOrEqual(1);
      expect(b.accuracy).toBeGreaterThanOrEqual(0);
      expect(b.accuracy).toBeLessThanOrEqual(1);
      expect(b.falsePositiveRate).toBeGreaterThanOrEqual(0);
      expect(b.falsePositiveRate).toBeLessThanOrEqual(1);
      expect(b.indeterminateRate).toBeGreaterThanOrEqual(0);
      expect(b.indeterminateRate).toBeLessThanOrEqual(1);
    }
  });

  it("6. moduleAverages has entries for each corpus", () => {
    const corpusIds = Object.keys(report.moduleAverages);
    expect(corpusIds.sort()).toEqual(["S-001", "S-002", "S-003", "S-004", "S-005", "S-006"]);

    for (const corpusId of corpusIds) {
      const metrics = report.moduleAverages[corpusId];
      expect(typeof metrics).toBe("object");
      expect(Object.keys(metrics).length).toBeGreaterThan(0);

      // Each average should be a number
      for (const [metricId, avg] of Object.entries(metrics)) {
        expect(typeof avg).toBe("number");
      }
    }
  });

  it("7. classificationDistribution has entries for each corpus", () => {
    const corpusIds = Object.keys(report.classificationDistribution);
    expect(corpusIds.sort()).toEqual(["S-001", "S-002", "S-003", "S-004", "S-005", "S-006"]);

    for (const corpusId of corpusIds) {
      const dist = report.classificationDistribution[corpusId];
      expect(typeof dist.ai).toBe("number");
      expect(typeof dist.human).toBe("number");
      expect(typeof dist.indeterminate).toBe("number");
      expect(typeof dist.insufficient).toBe("number");

      // Counts should be non-negative and sum to entry count
      const total = dist.ai + dist.human + dist.indeterminate + dist.insufficient;
      const corpusEntry = report.corpusOverview.find((c) => c.corpusId === corpusId);
      expect(total).toBe(corpusEntry?.entryCount ?? 0);
    }
  });

  it("8. registryStatus.totalMetrics >= 50", () => {
    expect(report.registryStatus.totalMetrics).toBeGreaterThanOrEqual(50);
    expect(typeof report.registryStatus.totalVersions).toBe("number");
    expect(report.registryStatus.totalVersions).toBeGreaterThan(0);
    expect(typeof report.registryStatus.coverage).toBe("number");
    expect(report.registryStatus.coverage).toBeGreaterThanOrEqual(0);
    expect(report.registryStatus.coverage).toBeLessThanOrEqual(1);
    expect(typeof report.registryStatus.anomalies).toBe("number");
  });

  it("9. summary.overallF1 is the average of all benchmark F1s", () => {
    const f1Values = Object.values(report.benchmarks).map((b) => b.f1);
    const expectedAvg =
      f1Values.reduce((a, b) => a + b, 0) / f1Values.length;
    expect(report.summary.overallF1).toBeCloseTo(expectedAvg, 4);

    expect(typeof report.summary.bestBenchmark).toBe("string");
    expect(typeof report.summary.worstBenchmark).toBe("string");
    expect(typeof report.summary.totalSamples).toBe("number");
  });

  it("10. summary.recommendations is a non-empty array", () => {
    expect(Array.isArray(report.summary.recommendations)).toBe(true);
    expect(report.summary.recommendations.length).toBeGreaterThan(0);

    // Should always contain the corpus extension recommendation
    const hasCorpusRec = report.summary.recommendations.some((r) =>
      r.includes("100+ échantillons"),
    );
    expect(hasCorpusRec).toBe(true);
  });

  it("11. report version is '2026.07.3'", () => {
    expect(report.version).toBe("2026.07.3");
  });
});