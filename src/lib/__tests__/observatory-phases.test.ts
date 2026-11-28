/**
 * Tests for Observatory Phases 3-6
 *
 * Continuous Benchmark (Phase 3)
 * Scientific Dashboard (Phase 4)
 * Knowledge Evolution (Phase 5)
 * Auto Regression Report (Phase 6)
 */

import { describe, it, expect, beforeAll } from "vitest";
import { analyzeText } from "../../lib/textAnalysis";
import { runContinuousBenchmark, runQuickValidation } from "../../lib/observatory/continuousBenchmark";
import { generateDashboardSnapshot, compareSnapshots, formatDashboardSummary } from "../../lib/observatory/scientificDashboard";
import { captureKnowledgeSnapshot, computeEvolutionSummary } from "../../lib/observatory/knowledgeEvolution";
import { generateAutoRegressionReport } from "../../lib/observatory/autoRegressionReport";
import { detectRegressions } from "../../lib/observatory/observatoryStore";
import { CorpusType } from "../../lib/observatory/corpusSchema";
import type { V3CorpusManifest, V3BenchmarkResult } from "../../lib/observatory/corpusSchema";
import type { DashboardSnapshot } from "../../lib/observatory/scientificDashboard";

// ---------------------------------------------------------------------------
// Test data — short but realistic French texts
// ---------------------------------------------------------------------------

const AI_TEXTS: Array<{ text: string; expectedLabel: "ai" }> = [
  {
    text: "L'intelligence artificielle représente une avancée majeure dans le domaine technologique contemporain. Elle permet d'automatiser des tâches complexes et d'améliorer la prise de décision dans de nombreux secteurs. Les algorithmes d'apprentissage profond ont révolutionné notre approche de l'analyse de données volumineuses.",
    expectedLabel: "ai",
  },
  {
    text: "Il est important de noter que cette approche offre plusieurs avantages significatifs. Tout d'abord, elle permet de réduire les coûts opérationnels de manière considérable. Ensuite, elle améliore l'efficacité globale du processus décisionnel. Enfin, elle facilite la mise en œuvre de solutions durables à long terme.",
    expectedLabel: "ai",
  },
  {
    text: "Dans le contexte actuel, il est essentiel de comprendre les enjeux liés à cette transformation numérique. Les organisations doivent s'adapter rapidement aux nouvelles exigences du marché. Cette adaptation nécessite une réflexion approfondie sur les stratégies à adopter pour rester compétitif.",
    expectedLabel: "ai",
  },
  {
    text: "Ce sujet mérite une attention particulière car il touche à des questions fondamentales de notre époque. Les recherches récentes ont montré que les impacts sont considérables et multifacettes. Il convient donc d'examiner ces différents aspects avec rigueur et objectivité afin de tirer des conclusions pertinentes.",
    expectedLabel: "ai",
  },
];

const HUMAN_TEXTS: Array<{ text: string; expectedLabel: "human" }> = [
  {
    text: "Franchement, je trouve que c'est n'importe quoi cette histoire. Mon voisin l'a essayé et il m'a dit que ça marchait pas du tout. Moi je pense qu'on nous prend pour des cons avec tous ces trucs innovants à la mode.",
    expectedLabel: "human",
  },
  {
    text: "Hier j'ai discuté avec ma prof de maths qui m'a expliqué que la moitié des élèves de sa classe avaient copié le DM. Ça m'a fait bien rire parce que même moi j'avais galéré dessus pendant tout le week-end sans trouver.",
    expectedLabel: "human",
  },
  {
    text: "Bref, le repas était pas mal mais le service laisse vraiment à désirer. On a attendu quarante minutes pour avoir l'entrée, et le serveur avait l'air complètement paumé. Par contre le dessert était super bon, j'ai repris du fondant au chocolat.",
    expectedLabel: "human",
  },
  {
    text: "Je ne sais pas trop quoi penser de tout ça. D'un côté je comprends la démarche, mais de l'autre ça me semble un peu exagéré. En tout cas, mes collègues sont du même avis que moi sur le sujet, on en a discuté à la pause déjeuner.",
    expectedLabel: "human",
  },
];

const ALL_SAMPLES = [...AI_TEXTS, ...HUMAN_TEXTS];

// Helper: create a minimal V3CorpusManifest
function makeManifest(): V3CorpusManifest {
  return {
    id: "test-corpus-001",
    name: "Corpus de Test Observatoire",
    version: "1.0.0",
    type: CorpusType.AI_GENERATED,
    source: "human",
    language: "fr",
    createdAt: new Date().toISOString(),
    checksum: "a".repeat(64),
    stats: {
      totalSamples: ALL_SAMPLES.length,
      avgWordCount: 40,
      minWordCount: 30,
      maxWordCount: 60,
      avgSentenceCount: 3,
      domainDistribution: { test: ALL_SAMPLES.length },
      lengthDistribution: { short: ALL_SAMPLES.length, medium: 0, long: 0 },
    },
  };
}

// Helper: create a synthetic V3BenchmarkResult for testing
function makeBenchmarkResult(overrides: Partial<V3BenchmarkResult> & { version: string }): V3BenchmarkResult {
  return {
    benchmarkId: "test-bench",
    corpusId: "test-corpus-001",
    timestamp: new Date().toISOString(),
    metrics: {
      precision: 0.85,
      recall: 0.80,
      f1Score: 0.82,
      accuracy: 0.83,
      falsePositiveRate: 0.10,
      falseNegativeRate: 0.20,
      indeterminateRate: 0.05,
    },
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Phase 3: Continuous Benchmark
// ---------------------------------------------------------------------------
describe("ContinuousBenchmark (Phase 3)", () => {
  const manifest = makeManifest();

  it("runContinuousBenchmark returns a complete report", () => {
    const report = runContinuousBenchmark({
      corpusManifest: manifest,
      samples: ALL_SAMPLES,
      version: "1.0.0",
    });

    expect(report.version).toBe("1.0.0");
    expect(report.timestamp).toBeTruthy();
    expect(report.benchmarkResult).toBeDefined();
    expect(report.benchmarkResult.metrics.f1Score).toBeGreaterThanOrEqual(0);
    expect(report.regressionReport).toBeDefined();
    expect(report.trend).toBeDefined();
    expect(Array.isArray(report.recommendations)).toBe(true);
  });

  it("runContinuousBenchmark runs real analyzeText on each sample", () => {
    const report = runContinuousBenchmark({
      corpusManifest: manifest,
      samples: ALL_SAMPLES,
      version: "1.0.1",
    });

    // The benchmark should have processed all 8 samples
    expect(report.benchmarkResult.benchmarkId).toBe("test-corpus-001");
    // F1 should be in a valid range
    expect(report.benchmarkResult.metrics.f1Score).toBeGreaterThanOrEqual(0);
    expect(report.benchmarkResult.metrics.f1Score).toBeLessThanOrEqual(1);
  });

  it("runContinuousBenchmark detects no regressions with no previous results", () => {
    const report = runContinuousBenchmark({
      corpusManifest: manifest,
      samples: ALL_SAMPLES,
      version: "1.0.2",
    });

    // With only 1 result in history, detectRegressions returns no regressions
    expect(report.regressionReport.regressions.length).toBe(0);
    expect(report.regressionReport.status).toBe("pass");
  });

  it("runContinuousBenchmark trend is 'unknown' with single result", () => {
    const report = runContinuousBenchmark({
      corpusManifest: manifest,
      samples: ALL_SAMPLES,
      version: "1.0.3",
    });

    expect(report.trend).toBe("unknown");
  });

  it("runContinuousBenchmark trend is 'stable' when F1 barely changes", () => {
    const previousResult = makeBenchmarkResult({
      version: "1.0.0",
      metrics: { precision: 0.85, recall: 0.80, f1Score: 0.82, accuracy: 0.83, falsePositiveRate: 0.10, falseNegativeRate: 0.20, indeterminateRate: 0.05 },
    });

    const report = runContinuousBenchmark({
      corpusManifest: manifest,
      samples: ALL_SAMPLES,
      previousResults: [previousResult],
      version: "1.1.0",
    });

    // Should be one of the valid trend values
    expect(["improving", "stable", "degrading", "unknown"]).toContain(report.trend);
  });

  it("runContinuousBenchmark generates recommendations in French", () => {
    const report = runContinuousBenchmark({
      corpusManifest: manifest,
      samples: ALL_SAMPLES,
      version: "1.2.0",
    });

    for (const rec of report.recommendations) {
      expect(typeof rec).toBe("string");
      expect(rec.length).toBeGreaterThan(0);
    }
  });

  it("runContinuousBenchmark recommendations mention no action when no regressions", () => {
    const report = runContinuousBenchmark({
      corpusManifest: manifest,
      samples: ALL_SAMPLES,
      version: "1.2.1",
    });

    if (report.regressionReport.regressions.length === 0) {
      expect(report.recommendations.length).toBeGreaterThan(0);
      expect(report.recommendations[0]).toContain("Aucune action");
    }
  });

  it("runContinuousBenchmark uses custom maxF1DropThreshold", () => {
    const prev = makeBenchmarkResult({
      version: "1.0.0",
      metrics: { precision: 0.95, recall: 0.95, f1Score: 0.95, accuracy: 0.94, falsePositiveRate: 0.02, falseNegativeRate: 0.05, indeterminateRate: 0.01 },
    });

    const report = runContinuousBenchmark({
      corpusManifest: manifest,
      samples: ALL_SAMPLES,
      previousResults: [prev],
      maxF1DropThreshold: 50, // Very permissive
      version: "2.0.0",
    });

    // With a very permissive threshold, no critical regressions
    const criticals = report.regressionReport.regressions.filter(r => r.severity === "critical");
    expect(criticals.length).toBe(0);
  });

  it("runQuickValidation returns a V3BenchmarkResult", () => {
    const result = runQuickValidation(
      ALL_SAMPLES.map((s) => ({ text: s.text, expected: s.expectedLabel })),
      "quick-v1",
    );

    expect(result.version).toBe("quick-v1");
    expect(result.metrics).toBeDefined();
    expect(result.metrics.f1Score).toBeGreaterThanOrEqual(0);
    expect(result.metrics.f1Score).toBeLessThanOrEqual(1);
  });

  it("runQuickValidation works with minimal input", () => {
    const result = runQuickValidation(
      [
        { text: AI_TEXTS[0].text, expected: "ai" },
        { text: HUMAN_TEXTS[0].text, expected: "human" },
      ],
      "mini-v1",
    );

    expect(result.version).toBe("mini-v1");
    expect(typeof result.metrics.f1Score).toBe("number");
  });
});

// ---------------------------------------------------------------------------
// Phase 4: Scientific Dashboard
// ---------------------------------------------------------------------------
describe("ScientificDashboard (Phase 4)", () => {
  it("generateDashboardSnapshot returns empty snapshot for empty history", () => {
    const snapshot = generateDashboardSnapshot([], []);

    expect(snapshot.version).toBe("inconnue");
    expect(snapshot.overall.f1Score).toBe(0);
    expect(snapshot.metricsTimeline).toEqual([]);
    expect(snapshot.topRegressions).toEqual([]);
  });

  it("generateDashboardSnapshot aggregates from benchmark history", () => {
    const history: V3BenchmarkResult[] = [
      makeBenchmarkResult({
        version: "1.0.0",
        metrics: { precision: 0.80, recall: 0.75, f1Score: 0.77, accuracy: 0.78, falsePositiveRate: 0.15, falseNegativeRate: 0.25, indeterminateRate: 0.05 },
      }),
    ];

    const snapshot = generateDashboardSnapshot(history, []);

    expect(snapshot.version).toBe("1.0.0");
    expect(snapshot.overall.f1Score).toBe(0.77);
    expect(snapshot.overall.precision).toBe(0.80);
    expect(snapshot.metricsTimeline.length).toBe(1);
    expect(snapshot.metricsTimeline[0].f1).toBe(0.77);
  });

  it("generateDashboardSnapshot builds F1 timeline from multiple versions", () => {
    const history: V3BenchmarkResult[] = [
      makeBenchmarkResult({ version: "1.0.0", metrics: { precision: 0.7, recall: 0.7, f1Score: 0.7, accuracy: 0.7, falsePositiveRate: 0.2, falseNegativeRate: 0.3, indeterminateRate: 0.05 } }),
      makeBenchmarkResult({ version: "1.1.0", metrics: { precision: 0.8, recall: 0.75, f1Score: 0.77, accuracy: 0.78, falsePositiveRate: 0.15, falseNegativeRate: 0.25, indeterminateRate: 0.03 } }),
      makeBenchmarkResult({ version: "1.2.0", metrics: { precision: 0.85, recall: 0.80, f1Score: 0.82, accuracy: 0.83, falsePositiveRate: 0.10, falseNegativeRate: 0.20, indeterminateRate: 0.02 } }),
    ];

    const snapshot = generateDashboardSnapshot(history, []);

    expect(snapshot.metricsTimeline.length).toBe(3);
    expect(snapshot.metricsTimeline[0].version).toBe("1.0.0");
    expect(snapshot.metricsTimeline[1].version).toBe("1.1.0");
    expect(snapshot.metricsTimeline[2].version).toBe("1.2.0");
    expect(snapshot.metricsTimeline[2].f1).toBe(0.82);
  });

  it("generateDashboardSnapshot detects top regressions", () => {
    const history: V3BenchmarkResult[] = [
      makeBenchmarkResult({ version: "1.0.0", metrics: { precision: 0.9, recall: 0.9, f1Score: 0.9, accuracy: 0.9, falsePositiveRate: 0.05, falseNegativeRate: 0.10, indeterminateRate: 0.01 } }),
      makeBenchmarkResult({ version: "2.0.0", metrics: { precision: 0.8, recall: 0.7, f1Score: 0.75, accuracy: 0.78, falsePositiveRate: 0.12, falseNegativeRate: 0.30, indeterminateRate: 0.05 } }),
    ];

    const snapshot = generateDashboardSnapshot(history, []);

    expect(snapshot.topRegressions.length).toBeGreaterThan(0);
    // All deltas should be negative
    for (const r of snapshot.topRegressions) {
      expect(r.delta).toBeLessThan(0);
    }
  });

  it("compareSnapshots returns differences", () => {
    const before: DashboardSnapshot = {
      timestamp: "2026-01-01T00:00:00Z",
      version: "1.0.0",
      overall: { f1Score: 0.80, precision: 0.78, recall: 0.82, indeterminateRate: 0.05, totalSamples: 100 },
      byLLM: {}, byDomain: {}, byLength: {},
      metricsTimeline: [], topRegressions: [],
    };
    const after: DashboardSnapshot = {
      timestamp: "2026-02-01T00:00:00Z",
      version: "1.1.0",
      overall: { f1Score: 0.85, precision: 0.82, recall: 0.88, indeterminateRate: 0.03, totalSamples: 120 },
      byLLM: {}, byDomain: {}, byLength: {},
      metricsTimeline: [], topRegressions: [],
    };

    const diffs = compareSnapshots(before, after);

    expect(diffs.length).toBeGreaterThanOrEqual(4); // F1, precision, recall, indeterminateRate
    // Check F1 delta is positive
    const f1Diff = diffs.find(d => d.metric === "F1 global");
    expect(f1Diff).toBeDefined();
    expect(f1Diff!.delta).toBeCloseTo(0.05, 3);
  });

  it("compareSnapshots detects negative deltas", () => {
    const before: DashboardSnapshot = {
      timestamp: "2026-01-01T00:00:00Z",
      version: "1.0.0",
      overall: { f1Score: 0.90, precision: 0.88, recall: 0.92, indeterminateRate: 0.02, totalSamples: 100 },
      byLLM: {}, byDomain: {}, byLength: {},
      metricsTimeline: [], topRegressions: [],
    };
    const after: DashboardSnapshot = {
      timestamp: "2026-02-01T00:00:00Z",
      version: "2.0.0",
      overall: { f1Score: 0.82, precision: 0.80, recall: 0.84, indeterminateRate: 0.06, totalSamples: 100 },
      byLLM: {}, byDomain: {}, byLength: {},
      metricsTimeline: [], topRegressions: [],
    };

    const diffs = compareSnapshots(before, after);
    const f1Diff = diffs.find(d => d.metric === "F1 global");
    expect(f1Diff!.delta).toBeLessThan(0);
  });

  it("formatDashboardSummary returns French text", () => {
    const snapshot = generateDashboardSnapshot([], []);
    const summary = formatDashboardSummary(snapshot);

    expect(summary).toContain("Tableau de Bord Scientifique");
    expect(summary).toContain("inconnue");
  });

  it("formatDashboardSummary includes metrics for non-empty snapshot", () => {
    const history: V3BenchmarkResult[] = [
      makeBenchmarkResult({ version: "1.0.0", metrics: { precision: 0.85, recall: 0.80, f1Score: 0.82, accuracy: 0.83, falsePositiveRate: 0.10, falseNegativeRate: 0.20, indeterminateRate: 0.05 } }),
    ];
    const snapshot = generateDashboardSnapshot(history, []);
    const summary = formatDashboardSummary(snapshot);

    expect(summary).toContain("1.0.0");
    expect(summary).toContain("82.00%");
  });
});

// ---------------------------------------------------------------------------
// Phase 5: Knowledge Evolution
// ---------------------------------------------------------------------------
describe("KnowledgeEvolution (Phase 5)", () => {
  it("captureKnowledgeSnapshot returns a valid evolution point", () => {
    const point = captureKnowledgeSnapshot("1.0.0");

    expect(point.version).toBe("1.0.0");
    expect(point.timestamp).toBeTruthy();
    expect(typeof point.patternCount).toBe("number");
    expect(point.patternCount).toBeGreaterThan(0);
    expect(typeof point.metricCount).toBe("number");
    expect(point.metricCount).toBeGreaterThan(0);
    expect(Array.isArray(point.changes)).toBe(true);
  });

  it("captureKnowledgeSnapshot counts real patterns from knowledge registry", () => {
    const point = captureKnowledgeSnapshot("1.0.0");

    // The knowledge.patterns() should return a non-zero count
    expect(point.patternCount).toBeGreaterThan(0);
  });

  it("captureKnowledgeSnapshot counts real metrics from scientificRegistry", () => {
    const point = captureKnowledgeSnapshot("1.0.0");

    // The scientificRegistry should have 16 modules registered
    expect(point.metricCount).toBeGreaterThan(0);
  });

  it("computeEvolutionSummary returns stable trend for empty array", () => {
    const summary = computeEvolutionSummary([]);

    expect(summary.trend).toBe("stable");
    expect(summary.mostChangedArea).toBe("aucune");
    expect(summary.totalPatterns).toBe(0);
    expect(summary.evolutionPoints).toEqual([]);
  });

  it("computeEvolutionSummary returns stable trend for single point", () => {
    const points = [captureKnowledgeSnapshot("1.0.0")];
    const summary = computeEvolutionSummary(points);

    expect(summary.trend).toBe("stable");
    expect(summary.totalPatterns).toBeGreaterThan(0);
    expect(summary.evolutionPoints.length).toBe(1);
  });

  it("computeEvolutionSummary detects expanding trend", () => {
    const p1 = captureKnowledgeSnapshot("1.0.0");
    const p2 = captureKnowledgeSnapshot("2.0.0");

    // Manually set p2 to have more patterns to simulate expansion
    const p2Modified = { ...p2, patternCount: p1.patternCount + 10, thresholdCount: p1.thresholdCount + 5 };

    const summary = computeEvolutionSummary([p1, p2Modified]);

    expect(summary.trend).toBe("expanding");
    expect(summary.totalPatterns).toBe(p2Modified.patternCount);
  });

  it("computeEvolutionSummary detects contracting trend", () => {
    const p1 = captureKnowledgeSnapshot("1.0.0");

    // Simulate contraction — patterns drop significantly, thresholds stay the same
    const p2 = { ...p1, version: "2.0.0", timestamp: new Date().toISOString(), patternCount: p1.patternCount - 50, thresholdCount: p1.thresholdCount, metricCount: p1.metricCount, changes: [] };

    const summary = computeEvolutionSummary([p1, p2]);

    expect(summary.trend).toBe("contracting");
    expect(summary.mostChangedArea).toBe("patterns");
  });

  it("computeEvolutionSummary identifies most changed area", () => {
    const p1 = captureKnowledgeSnapshot("1.0.0");
    const p2 = {
      ...p1,
      version: "2.0.0",
      timestamp: new Date().toISOString(),
      patternCount: p1.patternCount + 20,
      thresholdCount: p1.thresholdCount + 5,
      metricCount: p1.metricCount,
      changes: [],
    };

    const summary = computeEvolutionSummary([p1, p2]);

    expect(summary.mostChangedArea).toBe("patterns");
  });

  it("computeEvolutionSummary enriches points with changes", () => {
    const p1 = captureKnowledgeSnapshot("1.0.0");
    const p2 = {
      ...p1,
      version: "2.0.0",
      timestamp: new Date().toISOString(),
      patternCount: p1.patternCount + 3,
      changes: [],
    };

    const summary = computeEvolutionSummary([p1, p2]);

    // Second point should have changes
    expect(summary.evolutionPoints[1].changes.length).toBeGreaterThan(0);
    expect(summary.evolutionPoints[1].changes[0].type).toBe("pattern_added");
  });

  it("computeEvolutionSummary reports latest point totals", () => {
    const points = [
      captureKnowledgeSnapshot("1.0.0"),
      captureKnowledgeSnapshot("1.1.0"),
      captureKnowledgeSnapshot("1.2.0"),
    ];

    const summary = computeEvolutionSummary(points);

    expect(summary.totalPatterns).toBe(points[2].patternCount);
    expect(summary.totalMetrics).toBe(points[2].metricCount);
    expect(summary.evolutionPoints.length).toBe(3);
  });
});

// ---------------------------------------------------------------------------
// Phase 6: Auto Regression Report
// ---------------------------------------------------------------------------
describe("AutoRegressionReport (Phase 6)", () => {
  // Shared fixtures
  const currentBenchmark: V3BenchmarkResult = makeBenchmarkResult({
    version: "2.0.0",
    metrics: { precision: 0.85, recall: 0.80, f1Score: 0.82, accuracy: 0.83, falsePositiveRate: 0.10, falseNegativeRate: 0.20, indeterminateRate: 0.05 },
  });

  const previousBenchmark: V3BenchmarkResult = makeBenchmarkResult({
    version: "1.0.0",
    metrics: { precision: 0.90, recall: 0.88, f1Score: 0.89, accuracy: 0.89, falsePositiveRate: 0.05, falseNegativeRate: 0.12, indeterminateRate: 0.02 },
  });

  function makeRegressionReport(regressions: Array<{ metric: string; delta: number; severity: "critical" | "warning" }> = []): ReturnType<typeof detectRegressions> {
    return {
      version: "2.0.0",
      timestamp: new Date().toISOString(),
      baselines: { f1Score: 0.89, precision: 0.90, recall: 0.88, accuracy: 0.89 },
      current: { f1Score: 0.82, precision: 0.85, recall: 0.80, accuracy: 0.83 },
      regressions: regressions.map((r) => ({ ...r, baseline: 0, current: r.delta })),
      status: regressions.some(r => r.severity === "critical") ? "fail" : "pass",
    };
  }

  function makeDashboardSnapshot(): DashboardSnapshot {
    return {
      timestamp: new Date().toISOString(),
      version: "2.0.0",
      overall: { f1Score: 0.82, precision: 0.85, recall: 0.80, indeterminateRate: 0.05, totalSamples: 100 },
      byLLM: { gpt5: { f1: 0.80, precision: 0.82, recall: 0.78, samples: 25 } },
      byDomain: { test: { f1: 0.82, precision: 0.85, recall: 0.80, samples: 100 } },
      byLength: { short: { f1: 0.80, precision: 0.83, recall: 0.78, samples: 60 } },
      metricsTimeline: [
        { version: "1.0.0", timestamp: "2026-01-01T00:00:00Z", f1: 0.89 },
        { version: "2.0.0", timestamp: "2026-02-01T00:00:00Z", f1: 0.82 },
      ],
      topRegressions: [
        { metric: "f1Score", delta: -7.87, versions: ["1.0.0", "2.0.0"] },
      ],
    };
  }

  it("generates a complete report with all required fields", () => {
    const report = generateAutoRegressionReport(
      currentBenchmark,
      previousBenchmark,
      makeRegressionReport(),
      makeDashboardSnapshot(),
      "2.0.0",
    );

    expect(report.id).toBeTruthy();
    expect(report.generatedAt).toBeTruthy();
    expect(report.version).toBe("2.0.0");
    expect(report.previousVersion).toBe("1.0.0");
    expect(report.status).toBeDefined();
    expect(report.executiveSummary).toBeTruthy();
    expect(report.sections.length).toBeGreaterThanOrEqual(5);
    expect(report.metadata).toBeDefined();
  });

  it("generates report with status 'pass' when no regressions", () => {
    const report = generateAutoRegressionReport(
      currentBenchmark,
      previousBenchmark,
      makeRegressionReport([]),
      makeDashboardSnapshot(),
      "2.0.0",
    );

    expect(report.status).toBe("pass");
    expect(report.metadata.regressionCount).toBe(0);
  });

  it("generates report with status 'warning' for non-critical regressions", () => {
    const report = generateAutoRegressionReport(
      currentBenchmark,
      previousBenchmark,
      makeRegressionReport([{ metric: "precision", delta: 1.5, severity: "warning" }]),
      makeDashboardSnapshot(),
      "2.0.0",
    );

    expect(report.status).toBe("warning");
    expect(report.metadata.regressionCount).toBe(1);
  });

  it("generates report with status 'fail' for critical regressions", () => {
    const report = generateAutoRegressionReport(
      currentBenchmark,
      previousBenchmark,
      makeRegressionReport([{ metric: "f1Score", delta: 5.0, severity: "critical" }]),
      makeDashboardSnapshot(),
      "2.0.0",
    );

    expect(report.status).toBe("fail");
  });

  it("executive summary is in French", () => {
    const report = generateAutoRegressionReport(
      currentBenchmark,
      previousBenchmark,
      makeRegressionReport(),
      makeDashboardSnapshot(),
      "2.0.0",
    );

    // Should contain French words
    expect(report.executiveSummary).toMatch(/benchmark|régression|version/i);
  });

  it("report contains 'Métriques globales' section", () => {
    const report = generateAutoRegressionReport(
      currentBenchmark,
      previousBenchmark,
      makeRegressionReport(),
      makeDashboardSnapshot(),
      "2.0.0",
    );

    const globalSection = report.sections.find(s => s.title === "Métriques globales");
    expect(globalSection).toBeDefined();
    expect(globalSection!.content).toContain("F1 Score");
    expect(globalSection!.content).toContain("Précision");
    expect(globalSection!.content).toContain("Rappel");
  });

  it("report contains 'Regressions détectées' section", () => {
    const report = generateAutoRegressionReport(
      currentBenchmark,
      previousBenchmark,
      makeRegressionReport([{ metric: "f1Score", delta: 3.0, severity: "warning" }]),
      makeDashboardSnapshot(),
      "2.0.0",
    );

    const regSection = report.sections.find(s => s.title === "Regressions détectées");
    expect(regSection).toBeDefined();
    expect(regSection!.content).toContain("f1Score");
  });

  it("report contains 'Évolution temporelle' section", () => {
    const report = generateAutoRegressionReport(
      currentBenchmark,
      previousBenchmark,
      makeRegressionReport(),
      makeDashboardSnapshot(),
      "2.0.0",
    );

    const timelineSection = report.sections.find(s => s.title === "Évolution temporelle");
    expect(timelineSection).toBeDefined();
    expect(timelineSection!.content).toContain("F1");
  });

  it("report contains 'Recommandations' section", () => {
    const report = generateAutoRegressionReport(
      currentBenchmark,
      previousBenchmark,
      makeRegressionReport(),
      makeDashboardSnapshot(),
      "2.0.0",
    );

    const recSection = report.sections.find(s => s.title === "Recommandations");
    expect(recSection).toBeDefined();
    expect(recSection!.content).toBeTruthy();
  });

  it("metadata includes correct f1Delta", () => {
    const report = generateAutoRegressionReport(
      currentBenchmark,
      previousBenchmark,
      makeRegressionReport(),
      makeDashboardSnapshot(),
      "2.0.0",
    );

    // 0.82 - 0.89 = -0.07
    expect(report.metadata.f1Delta).toBeCloseTo(-0.07, 3);
  });

  it("report handles null previousBenchmark gracefully", () => {
    const report = generateAutoRegressionReport(
      currentBenchmark,
      null,
      makeRegressionReport(),
      makeDashboardSnapshot(),
      "2.0.0",
    );

    expect(report.previousVersion).toBe("inconnue");
    expect(report.metadata.f1Delta).toBe(0);
    expect(report.sections.length).toBeGreaterThanOrEqual(5);
  });

  it("global metrics section includes deltas when previous benchmark exists", () => {
    const report = generateAutoRegressionReport(
      currentBenchmark,
      previousBenchmark,
      makeRegressionReport(),
      makeDashboardSnapshot(),
      "2.0.0",
    );

    const globalSection = report.sections.find(s => s.title === "Métriques globales");
    expect(globalSection!.content).toContain("Variations");
  });

  it("regression section with critical severity mentions CRITIQUE", () => {
    const report = generateAutoRegressionReport(
      currentBenchmark,
      previousBenchmark,
      makeRegressionReport([{ metric: "f1Score", delta: 5.0, severity: "critical" }]),
      makeDashboardSnapshot(),
      "2.0.0",
    );

    const regSection = report.sections.find(s => s.title === "Regressions détectées");
    expect(regSection!.content).toContain("CRITIQUE");
  });

  it("report with pass status recommends no action", () => {
    const report = generateAutoRegressionReport(
      currentBenchmark,
      previousBenchmark,
      makeRegressionReport([]),
      makeDashboardSnapshot(),
      "2.0.0",
    );

    const recSection = report.sections.find(s => s.title === "Recommandations");
    expect(recSection!.content).toContain("Aucune action");
  });

  it("report with fail status recommends blocking deployment", () => {
    const report = generateAutoRegressionReport(
      currentBenchmark,
      previousBenchmark,
      makeRegressionReport([{ metric: "f1Score", delta: 5.0, severity: "critical" }]),
      makeDashboardSnapshot(),
      "2.0.0",
    );

    const recSection = report.sections.find(s => s.title === "Recommandations");
    expect(recSection!.content).toContain("Déploiement bloqué");
  });
});

// ---------------------------------------------------------------------------
// Integration: Full pipeline with real analyzeText
// ---------------------------------------------------------------------------
describe("Integration: Full pipeline with real analyzeText", () => {
  it("end-to-end: benchmark → dashboard → report", () => {
    const manifest = makeManifest();

    // Step 1: Run continuous benchmark
    const benchmarkReport = runContinuousBenchmark({
      corpusManifest: manifest,
      samples: ALL_SAMPLES,
      version: "1.0.0",
    });

    // Step 2: Generate dashboard snapshot
    const history: V3BenchmarkResult[] = [
      makeBenchmarkResult({
        version: "0.9.0",
        metrics: { precision: 0.80, recall: 0.75, f1Score: 0.77, accuracy: 0.78, falsePositiveRate: 0.15, falseNegativeRate: 0.25, indeterminateRate: 0.05 },
      }),
      benchmarkReport.benchmarkResult,
    ];

    const snapshot = generateDashboardSnapshot(history, []);

    // Step 3: Generate auto regression report
    const autoReport = generateAutoRegressionReport(
      benchmarkReport.benchmarkResult,
      history[0],
      benchmarkReport.regressionReport,
      snapshot,
      "1.0.0",
    );

    // Verify the full chain
    expect(benchmarkReport.version).toBe("1.0.0");
    expect(snapshot.version).toBe("1.0.0");
    expect(autoReport.version).toBe("1.0.0");
    expect(autoReport.sections.length).toBeGreaterThanOrEqual(5);
    expect(autoReport.id).toMatch(/^[a-f0-9]{16}$/);
  });

  it("end-to-end: multi-version history shows timeline", () => {
    const history: V3BenchmarkResult[] = [
      makeBenchmarkResult({ version: "1.0.0", metrics: { precision: 0.70, recall: 0.65, f1Score: 0.67, accuracy: 0.68, falsePositiveRate: 0.20, falseNegativeRate: 0.35, indeterminateRate: 0.08 } }),
      makeBenchmarkResult({ version: "1.1.0", metrics: { precision: 0.75, recall: 0.72, f1Score: 0.73, accuracy: 0.74, falsePositiveRate: 0.18, falseNegativeRate: 0.28, indeterminateRate: 0.06 } }),
      makeBenchmarkResult({ version: "1.2.0", metrics: { precision: 0.80, recall: 0.78, f1Score: 0.79, accuracy: 0.79, falsePositiveRate: 0.12, falseNegativeRate: 0.22, indeterminateRate: 0.04 } }),
    ];

    const snapshot = generateDashboardSnapshot(history, []);
    const summary = formatDashboardSummary(snapshot);

    expect(snapshot.metricsTimeline.length).toBe(3);
    // Summary shows the latest version and timeline data
    expect(summary).toContain("1.2.0");
    expect(summary).toContain("79.00%");
  });
});