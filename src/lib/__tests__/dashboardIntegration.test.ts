/**
 * Dashboard Integration Tests — obs-p4
 *
 * Validates the scientific dashboard pipeline:
 *   generateScientificValidationReport → generateDashboardSnapshot → formatDashboardSummary
 */

import { describe, it, expect } from "vitest";
import { generateScientificValidationReport } from "../observatory/scientificValidation";
import type { ScientificValidationReport } from "../observatory/scientificValidation";
import { executeAllBenchmarks } from "../observatory/runBenchmarks";
import {
  generateDashboardSnapshot,
  formatDashboardSummary,
} from "../observatory/scientificDashboard";

describe("Dashboard Integration", () => {
  let report: ScientificValidationReport;

  it("1. generateScientificValidationReport returns a valid report", () => {
    report = generateScientificValidationReport();
    expect(report).toBeDefined();
    expect(typeof report.version).toBe("string");
    expect(typeof report.timestamp).toBe("string");
  });

  it("2. report has benchmark results for all 5 models", () => {
    const ids = Object.keys(report.benchmarks);
    expect(ids.length).toBe(5);
    expect(ids).toContain("S-006");
    expect(ids).toContain("S-007");
    expect(ids).toContain("S-008");
    expect(ids).toContain("S-009");
    expect(ids).toContain("S-010");

    for (const id of ids) {
      const b = report.benchmarks[id];
      expect(b.name).toBeDefined();
      expect(typeof b.precision).toBe("number");
      expect(typeof b.recall).toBe("number");
      expect(typeof b.f1).toBe("number");
      expect(typeof b.passed).toBe("boolean");
    }
  });

  it("3. report has corpus overview for all 5 corpora", () => {
    const corpusIds = report.corpusOverview.map((c) => c.corpusId);
    expect(corpusIds.length).toBeGreaterThanOrEqual(5);
    expect(corpusIds).toContain("S-001");
    expect(corpusIds).toContain("S-002");
    expect(corpusIds).toContain("S-003");
    expect(corpusIds).toContain("S-004");
    expect(corpusIds).toContain("S-005");
  });

  it("4. report has registry status with totalMetrics >= 50", () => {
    expect(report.registryStatus).toBeDefined();
    expect(typeof report.registryStatus.totalMetrics).toBe("number");
    expect(report.registryStatus.totalMetrics).toBeGreaterThanOrEqual(50);
    expect(typeof report.registryStatus.coverage).toBe("number");
    expect(typeof report.registryStatus.anomalies).toBe("number");
  });

  it("5. report summary has recommendations", () => {
    expect(report.summary).toBeDefined();
    expect(Array.isArray(report.summary.recommendations)).toBe(true);
    expect(report.summary.recommendations.length).toBeGreaterThanOrEqual(1);
    expect(typeof report.summary.overallF1).toBe("number");
    expect(typeof report.summary.bestBenchmark).toBe("string");
    expect(typeof report.summary.worstBenchmark).toBe("string");
  });

  it("6. generateDashboardSnapshot works with benchmark results", () => {
    const benchmarkResults = executeAllBenchmarks();
    const entries = Object.values(benchmarkResults);
    const snapshot = generateDashboardSnapshot(entries, []);
    expect(snapshot).toBeDefined();
    expect(typeof snapshot.timestamp).toBe("string");
    expect(typeof snapshot.version).toBe("string");
    expect(snapshot.overall).toBeDefined();
  });

  it("7. snapshot has overall metrics in valid range", () => {
    const benchmarkResults = executeAllBenchmarks();
    const entries = Object.values(benchmarkResults);
    const snapshot = generateDashboardSnapshot(entries, []);
    const { f1Score, precision, recall, indeterminateRate } = snapshot.overall;

    expect(f1Score).toBeGreaterThanOrEqual(0);
    expect(f1Score).toBeLessThanOrEqual(1);
    expect(precision).toBeGreaterThanOrEqual(0);
    expect(precision).toBeLessThanOrEqual(1);
    expect(recall).toBeGreaterThanOrEqual(0);
    expect(recall).toBeLessThanOrEqual(1);
    expect(indeterminateRate).toBeGreaterThanOrEqual(0);
    expect(indeterminateRate).toBeLessThanOrEqual(1);
  });

  it("8. formatDashboardSummary returns non-empty string containing 'Tableau de Bord'", () => {
    const benchmarkResults = executeAllBenchmarks();
    const entries = Object.values(benchmarkResults);
    const snapshot = generateDashboardSnapshot(entries, []);
    const summary = formatDashboardSummary(snapshot);

    expect(typeof summary).toBe("string");
    expect(summary.length).toBeGreaterThan(0);
    expect(summary).toContain("Tableau de Bord");
  });
});