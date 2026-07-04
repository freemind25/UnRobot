/**
 * Observatory — Automatic Regression Pipeline
 *
 * Provides a single CI-gate function `runRegressionPipeline()` that:
 * 1. Executes all 5 benchmarks (S-006 through S-010)
 * 2. Compares against a stored baseline (if any)
 * 3. Checks F1 >= minF1 threshold per benchmark
 * 4. Returns a structured result with a full text report
 *
 * Exit code convention: status "pass" → CI green, "fail" → CI red.
 */

import { executeAllBenchmarks, generateBenchmarkReport } from "./runBenchmarks";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface RegressionPipelineResult {
  status: "pass" | "fail";
  version: string;
  timestamp: string;
  benchmarks: Record<
    string,
    {
      f1: number;
      precision: number;
      recall: number;
      passed: boolean;
      regressions: string[];
    }
  >;
  overallF1: number;
  regressions: string[];
  recommendations: string[];
  report: string;
}

// ---------------------------------------------------------------------------
// In-memory baseline store
// ---------------------------------------------------------------------------

let savedBaseline: RegressionPipelineResult | null = null;

/**
 * Save a pipeline result as the baseline for future comparisons.
 * Stored in module-level memory (process-scoped).
 */
export function saveBaseline(result: RegressionPipelineResult): void {
  savedBaseline = result;
}

/**
 * Load the previously saved baseline, or null if none has been saved.
 */
export function loadBaseline(): RegressionPipelineResult | null {
  return savedBaseline;
}

// ---------------------------------------------------------------------------
// Core
// ---------------------------------------------------------------------------

/**
 * Run the full regression pipeline as a CI gate.
 *
 * 1. Executes all 5 benchmarks (S-006 through S-010)
 * 2. Checks each benchmark F1 >= `minF1` (default 0.60)
 * 3. Compares against baseline if one has been saved (F1 drop > `maxF1Drop`%)
 * 4. Generates a comprehensive text report
 *
 * Returns status "pass" if ALL benchmarks meet the minF1 threshold,
 * "fail" otherwise.
 */
export function runRegressionPipeline(config?: {
  maxF1Drop?: number; // default 2.0 (percentage points)
  minF1?: number; // default 0.60
  version?: string; // default "2026.07.3"
}): RegressionPipelineResult {
  const maxF1Drop = config?.maxF1Drop ?? 2.0;
  const minF1 = config?.minF1 ?? 0.60;
  const version = config?.version ?? "2026.07.3";
  const timestamp = new Date().toISOString();

  // 1. Execute all benchmarks
  const benchmarkResults = executeAllBenchmarks();

  // 2. Get the base report from runBenchmarks
  const baseReport = generateBenchmarkReport(benchmarkResults);

  // 3. Load baseline for comparison
  const baseline = loadBaseline();

  // 4. Process each benchmark
  const benchmarkIds = Object.keys(benchmarkResults).sort();
  const benchmarks: RegressionPipelineResult["benchmarks"] = {};
  const allRegressions: string[] = [];
  let allPassed = true;

  for (const id of benchmarkIds) {
    const m = benchmarkResults[id].metrics;
    const f1 = m.f1Score;
    const precision = m.precision;
    const recall = m.recall;
    const regressions: string[] = [];

    // Check minF1 threshold
    const meetsMinF1 = f1 >= minF1;
    if (!meetsMinF1) {
      regressions.push(
        `F1 = ${f1.toFixed(4)} is below minimum threshold ${minF1}`,
      );
      allPassed = false;
    }

    // Check baseline regression (F1 drop > maxF1Drop percentage points)
    if (baseline?.benchmarks?.[id]) {
      const baselineF1 = baseline.benchmarks[id].f1;
      const f1DropPp = baselineF1 - f1; // in absolute points (0–1 scale)
      const f1DropPercent = baselineF1 > 0 ? (f1DropPp / baselineF1) * 100 : 0;

      if (f1DropPercent > maxF1Drop) {
        regressions.push(
          `F1 dropped from ${baselineF1.toFixed(4)} to ${f1.toFixed(4)} (-${f1DropPercent.toFixed(2)}%) — exceeds ${maxF1Drop}% threshold`,
        );
        allPassed = false;
      }
    }

    benchmarks[id] = {
      f1: Math.round(f1 * 10000) / 10000,
      precision: Math.round(precision * 10000) / 10000,
      recall: Math.round(recall * 10000) / 10000,
      passed: meetsMinF1 && regressions.length === 0,
      regressions,
    };

    allRegressions.push(...regressions.map((r) => `${id}: ${r}`));
  }

  // 5. Compute overall F1
  const f1Scores = benchmarkIds.map((id) => benchmarkResults[id].metrics.f1Score);
  const overallF1 =
    f1Scores.length > 0
      ? Math.round((f1Scores.reduce((a, b) => a + b, 0) / f1Scores.length) * 10000) / 10000
      : 0;

  // 6. Generate recommendations
  const recommendations = generateRecommendations(
    benchmarks,
    benchmarkIds,
    allRegressions,
    overallF1,
    minF1,
    baseline !== null,
  );

  // 7. Build comprehensive text report
  const report = buildFullReport({
    version,
    timestamp,
    status: allPassed ? "pass" : "fail",
    benchmarkIds,
    benchmarks,
    benchmarkResults,
    overallF1,
    allRegressions,
    recommendations,
    baseReport,
    baseline,
    minF1,
    maxF1Drop,
  });

  return {
    status: allPassed ? "pass" : "fail",
    version,
    timestamp,
    benchmarks,
    overallF1,
    regressions: allRegressions,
    recommendations,
    report,
  };
}

// ---------------------------------------------------------------------------
// Report builder
// ---------------------------------------------------------------------------

interface ReportContext {
  version: string;
  timestamp: string;
  status: "pass" | "fail";
  benchmarkIds: string[];
  benchmarks: RegressionPipelineResult["benchmarks"];
  benchmarkResults: Record<string, { metrics: { f1Score: number; precision: number; recall: number; accuracy: number } }>;
  overallF1: number;
  allRegressions: string[];
  recommendations: string[];
  baseReport: string;
  baseline: RegressionPipelineResult | null;
  minF1: number;
  maxF1Drop: number;
}

function buildFullReport(ctx: ReportContext): string {
  const lines: string[] = [];

  // Header
  lines.push("=".repeat(72));
  lines.push("  REGRESSION PIPELINE — CI Gate Report");
  lines.push("=".repeat(72));
  lines.push(`  Version   : ${ctx.version}`);
  lines.push(`  Timestamp : ${ctx.timestamp}`);
  lines.push(`  Status    : ${ctx.status === "pass" ? "✅ PASS" : "❌ FAIL"}`);
  lines.push(`  Threshold : minF1=${ctx.minF1}, maxF1Drop=${ctx.maxF1Drop}%`);
  lines.push("");

  // Per-benchmark results table
  lines.push("-".repeat(72));
  lines.push("  Benchmark Results");
  lines.push("-".repeat(72));
  lines.push(
    `  ${"ID".padEnd(8)} ${"F1".padEnd(10)} ${"Precision".padEnd(12)} ${"Recall".padEnd(10)} ${"Status".padEnd(8)}`,
  );
  lines.push("  " + "-".repeat(50));

  for (const id of ctx.benchmarkIds) {
    const b = ctx.benchmarks[id];
    const statusStr = b.passed ? "✅" : "❌";
    lines.push(
      `  ${id.padEnd(8)} ${b.f1.toFixed(4).padEnd(10)} ${b.precision.toFixed(4).padEnd(12)} ${b.recall.toFixed(4).padEnd(10)} ${statusStr.padEnd(8)}`,
    );

    if (b.regressions.length > 0) {
      for (const r of b.regressions) {
        lines.push(`    ⚠  ${r}`);
      }
    }
  }
  lines.push("");

  // Baseline comparison
  if (ctx.baseline) {
    lines.push("-".repeat(72));
    lines.push("  Baseline Comparison");
    lines.push("-".repeat(72));
    lines.push(`  Baseline version : ${ctx.baseline.version}`);
    lines.push(`  Baseline F1      : ${ctx.baseline.overallF1.toFixed(4)}`);
    lines.push(`  Current F1       : ${ctx.overallF1.toFixed(4)}`);
    const delta = ctx.overallF1 - ctx.baseline.overallF1;
    const sign = delta >= 0 ? "+" : "";
    lines.push(`  Delta            : ${sign}${(delta * 100).toFixed(2)}pp`);
    lines.push("");
  }

  // Overall metrics
  lines.push("-".repeat(72));
  lines.push("  Overall Metrics");
  lines.push("-".repeat(72));
  lines.push(`  Overall F1 : ${ctx.overallF1.toFixed(4)}`);
  lines.push(`  Benchmarks : ${ctx.benchmarkIds.length}`);
  lines.push(`  Passed     : ${ctx.benchmarkIds.filter((id) => ctx.benchmarks[id].passed).length}/${ctx.benchmarkIds.length}`);
  lines.push("");

  // Regressions
  if (ctx.allRegressions.length > 0) {
    lines.push("-".repeat(72));
    lines.push("  Regressions");
    lines.push("-".repeat(72));
    for (const r of ctx.allRegressions) {
      lines.push(`  🔴 ${r}`);
    }
    lines.push("");
  }

  // Recommendations
  if (ctx.recommendations.length > 0) {
    lines.push("-".repeat(72));
    lines.push("  Recommendations");
    lines.push("-".repeat(72));
    for (const rec of ctx.recommendations) {
      lines.push(`  • ${rec}`);
    }
    lines.push("");
  }

  // Raw benchmark report
  lines.push("=".repeat(72));
  lines.push("  Raw Benchmark Report (generated by runBenchmarks)");
  lines.push("=".repeat(72));
  lines.push(ctx.baseReport);
  lines.push("=".repeat(72));

  return lines.join("\n");
}

// ---------------------------------------------------------------------------
// Recommendations
// ---------------------------------------------------------------------------

function generateRecommendations(
  benchmarks: RegressionPipelineResult["benchmarks"],
  benchmarkIds: string[],
  allRegressions: string[],
  overallF1: number,
  minF1: number,
  hasBaseline: boolean,
): string[] {
  const recs: string[] = [];

  if (allRegressions.length === 0) {
    recs.push("All benchmarks pass. No action required.");
    return recs;
  }

  // Check which benchmarks failed minF1
  const failingBenchmarks = benchmarkIds.filter((id) => benchmarks[id].f1 < minF1);
  if (failingBenchmarks.length > 0) {
    recs.push(
      `${failingBenchmarks.length} benchmark(s) below minF1=${minF1}: ${failingBenchmarks.join(", ")}. Investigate detection logic for these targets.`,
    );
  }

  // Check for baseline regressions
  const baselineRegressions = allRegressions.filter((r) => r.includes("dropped from"));
  if (baselineRegressions.length > 0) {
    recs.push(
      `${baselineRegressions.length} regression(s) detected against baseline. Compare recent changes that may affect detection accuracy.`,
    );
  }

  // Overall F1 guidance
  if (overallF1 < 0.7) {
    recs.push("Overall F1 is below 0.70. Consider expanding the corpus or tuning detection thresholds.");
  }

  if (hasBaseline && allRegressions.length > 0) {
    recs.push("Run `saveBaseline(result)` after fixing regressions to update the reference point.");
  }

  return recs;
}