/**
 * Tests for the automatic regression pipeline (CI gate).
 */

import { describe, it, expect, beforeEach } from "vitest";
import {
  runRegressionPipeline,
  saveBaseline,
  loadBaseline,
  type RegressionPipelineResult,
} from "../regressionPipeline";

const BENCHMARK_IDS = ["S-006", "S-007", "S-008", "S-009", "S-010"];

describe("runRegressionPipeline", () => {
  // Shared result — computed once for tests 1–10
  let result: RegressionPipelineResult;

  // Test 1: returns a valid result
  it("1. returns a valid result with all required fields", () => {
    result = runRegressionPipeline();
    expect(result).toBeDefined();
    expect(result.status).toBeDefined();
    expect(result.version).toBeDefined();
    expect(result.timestamp).toBeDefined();
    expect(result.benchmarks).toBeDefined();
    expect(result.overallF1).toBeDefined();
    expect(result.regressions).toBeDefined();
    expect(result.recommendations).toBeDefined();
    expect(result.report).toBeDefined();
  });

  // Test 2: status is 'pass' or 'fail'
  it("2. result.status is 'pass' or 'fail'", () => {
    expect(["pass", "fail"]).toContain(result.status);
  });

  // Test 3: exactly 5 benchmark entries
  it("3. result has exactly 5 benchmark entries (S-006 through S-010)", () => {
    const ids = Object.keys(result.benchmarks);
    expect(ids).toHaveLength(5);
    expect(ids.sort()).toEqual(BENCHMARK_IDS);
  });

  // Test 4: all F1 scores in [0, 1]
  it("4. all benchmark F1 scores are in [0, 1]", () => {
    for (const id of BENCHMARK_IDS) {
      const b = result.benchmarks[id];
      expect(b.f1).toBeGreaterThanOrEqual(0);
      expect(b.f1).toBeLessThanOrEqual(1);
    }
  });

  // Test 5: overallF1 is the average of all benchmark F1s
  it("5. overallF1 is the average of all benchmark F1s", () => {
    const f1Values = BENCHMARK_IDS.map((id) => result.benchmarks[id].f1);
    const expected = f1Values.reduce((a, b) => a + b, 0) / f1Values.length;
    // Round to 4 decimal places for comparison
    expect(result.overallF1).toBeCloseTo(expected, 3);
  });

  // Test 6: report contains each benchmark ID
  it("6. report string contains each benchmark ID", () => {
    for (const id of BENCHMARK_IDS) {
      expect(result.report).toContain(id);
    }
  });

  // Test 7: report contains the overall F1
  it("7. report contains the overall F1", () => {
    expect(result.report).toContain(result.overallF1.toFixed(4));
  });

  // Test 8: with minF1: 0.99 → status should be 'fail'
  it("8. with minF1: 0.99, result.status should be 'fail'", () => {
    const highThreshold = runRegressionPipeline({ minF1: 0.99 });
    expect(highThreshold.status).toBe("fail");
  });

  // Test 9: with default config, all benchmarks have .passed === true
  it("9. with default config, all benchmarks have .passed === true", () => {
    for (const id of BENCHMARK_IDS) {
      expect(result.benchmarks[id].passed, `${id} should pass with default config`).toBe(true);
    }
  });

  // Test 10: recommendations array exists (may be empty)
  it("10. recommendations array exists (may be empty)", () => {
    expect(Array.isArray(result.recommendations)).toBe(true);
  });
});

describe("baseline snapshot mechanism", () => {
  beforeEach(() => {
    // Clear baseline before each test in this describe block
    // We run a fresh pipeline to get a result to save
  });

  // Test 11: saveBaseline then loadBaseline returns the saved result
  it("11. saveBaseline(result) then loadBaseline() returns the saved result", () => {
    // Run a pipeline to get a result
    const pipelineResult = runRegressionPipeline();

    // Save it
    saveBaseline(pipelineResult);

    // Load it back
    const loaded = loadBaseline();

    expect(loaded).not.toBeNull();
    expect(loaded!.version).toBe(pipelineResult.version);
    expect(loaded!.status).toBe(pipelineResult.status);
    expect(loaded!.overallF1).toBe(pipelineResult.overallF1);
    expect(Object.keys(loaded!.benchmarks)).toEqual(Object.keys(pipelineResult.benchmarks));
  });

  // Test 12: after saving a baseline, running pipeline with lower minF1 still shows baseline comparison
  it("12. after saving a baseline, running pipeline with lower minF1 still shows the baseline comparison in the report", () => {
    // First, save a baseline
    const baselineResult = runRegressionPipeline();
    saveBaseline(baselineResult);

    // Now run the pipeline again with a very low minF1 (should still pass minF1 check)
    const currentResult = runRegressionPipeline({ minF1: 0.0 });

    // The report should mention the baseline version
    expect(currentResult.report).toContain("Baseline version");
    expect(currentResult.report).toContain(baselineResult.version);

    // The report should mention "Baseline Comparison" section
    expect(currentResult.report).toContain("Baseline Comparison");
  });
});