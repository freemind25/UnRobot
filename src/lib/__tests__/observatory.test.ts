/**
 * Tests for the Observatory Dashboard (Phases 1-6)
 *
 * Uses hand-crafted mock objects that satisfy the CorpusManifest and
 * BenchmarkResult interfaces so we never import heavy modules.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  ObservatoryPhase,
  type ObservatoryStatus,
  type RegressionAlert,
  type MetricsHistoryEntry,
  type CorpusManifest,
  type BenchmarkResult,
  ObservatoryDashboard,
  CORPUS_DEFINITIONS,
  BENCHMARK_CONFIGS,
} from '../observatory/index';

// ---------------------------------------------------------------------------
// Mock factories
// ---------------------------------------------------------------------------

function mockManifest(overrides: Partial<CorpusManifest> = {}): CorpusManifest {
  return {
    corpusId: 'S-001',
    name: 'Corpus Académique',
    description: 'Test corpus',
    version: '2026.07.0',
    language: ['fr', 'en'],
    targetSize: 500,
    currentSize: 250,
    checksum: 'abc123',
    stats: {
      totalWords: 125000,
      avgWordCount: 500,
      minWordCount: 200,
      maxWordCount: 800,
      avgSentenceCount: 25,
      sourceDistribution: { human: 125, ai: 125 },
      domainDistribution: { academic: 250 },
    },
    lastUpdated: '2026-01-15T10:00:00Z',
    ...overrides,
  };
}

function mockResult(overrides: Partial<BenchmarkResult> = {}): BenchmarkResult {
  return {
    benchmarkId: 'S-006',
    timestamp: '2026-01-20T12:00:00Z',
    totalSamples: 100,
    truePositive: 45,
    trueNegative: 45,
    falsePositive: 5,
    falseNegative: 5,
    indeterminate: 0,
    precision: 0.9,
    recall: 0.9,
    f1: 0.9,
    indeterminateRate: 0,
    falsePositiveRate: 0.1,
    passed: true,
    perDomainResults: {
      academic: { precision: 0.9, recall: 0.9, f1: 0.9 },
    },
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('ObservatoryPhase enum', () => {
  it('has all six phases', () => {
    expect(Object.keys(ObservatoryPhase).length).toBe(6);
    expect(ObservatoryPhase.DATASETS).toBe('DATASETS');
    expect(ObservatoryPhase.BENCHMARKS).toBe('BENCHMARKS');
    expect(ObservatoryPhase.CONTINUOUS_BENCHMARK).toBe('CONTINUOUS_BENCHMARK');
    expect(ObservatoryPhase.SCIENTIFIC_DASHBOARD).toBe('SCIENTIFIC_DASHBOARD');
    expect(ObservatoryPhase.KNOWLEDGE_EVOLUTION).toBe('KNOWLEDGE_EVOLUTION');
    expect(ObservatoryPhase.AUTOMATIC_REGRESSION_REPORTS).toBe('AUTOMATIC_REGRESSION_REPORTS');
  });
});

describe('ObservatoryDashboard', () => {
  let dashboard: ObservatoryDashboard;

  beforeEach(() => {
    dashboard = new (ObservatoryDashboard as any).constructor();
    // Use the getInstance pattern but with a fresh instance for isolation
    // We'll access it via a separate path
  });

  // To get a fresh instance for each test, we use the singleton but reset it.
  // Better approach: create a fresh dashboard for each test using the exported class.
  // The constructor is private, so we test through getInstance + reset.

  // Let's restructure to use the real singleton pattern with reset.

  function freshDashboard(): ObservatoryDashboard {
    const d = ObservatoryDashboard.getInstance();
    d.reset();
    return d;
  }

  describe('getStatus() — initial state', () => {
    it('returns not_started for all phases when nothing is registered', () => {
      const d = freshDashboard();
      const status = d.getStatus();

      for (const phase of Object.values(ObservatoryPhase)) {
        expect(status.phases[phase].status).toBe('not_started');
        expect(status.phases[phase].progress).toBe(0);
      }

      expect(status.totalCorpusSize).toBe(0);
      expect(status.totalBenchmarksRun).toBe(0);
      expect(status.lastBenchmarkDate).toBeNull();
      expect(status.regressionAlerts).toBe(0);
    });
  });

  describe('DATASETS phase progress', () => {
    it('progress is 0 when no corpora registered', () => {
      const d = freshDashboard();
      const { progress } = d.getPhaseProgress(ObservatoryPhase.DATASETS);
      expect(progress).toBe(0);
    });

    it('progress reflects registered corpus sizes vs CORPUS_DEFINITIONS targets', () => {
      const d = freshDashboard();

      // Register S-001 at 50% (250/500)
      d.registerCorpus(mockManifest({ corpusId: 'S-001', currentSize: 250, targetSize: 500 }));

      // Total target from CORPUS_DEFINITIONS = 500+500+300+1000+300+1500+0+1200 = 5300
      // Current = 250, progress = round(250/5300 * 100) = 5
      const { progress } = d.getPhaseProgress(ObservatoryPhase.DATASETS);
      expect(progress).toBe(5);
    });

    it('progress reaches 100 when all corpora at target size', () => {
      const d = freshDashboard();

      for (const def of CORPUS_DEFINITIONS) {
        d.registerCorpus(
          mockManifest({
            corpusId: def.corpusId,
            currentSize: def.targetSize,
            targetSize: def.targetSize,
          }),
        );
      }

      const { progress, status } = d.getPhaseProgress(ObservatoryPhase.DATASETS);
      expect(progress).toBe(100);
      expect(status).toBe('complete');
    });

    it('status is in_progress when partially filled', () => {
      const d = freshDashboard();
      d.registerCorpus(mockManifest({ corpusId: 'S-001', currentSize: 100, targetSize: 500 }));

      const { status } = d.getPhaseProgress(ObservatoryPhase.DATASETS);
      expect(status).toBe('in_progress');
    });
  });

  describe('BENCHMARKS phase progress', () => {
    it('progress is 0 when no benchmarks recorded', () => {
      const d = freshDashboard();
      const { progress } = d.getPhaseProgress(ObservatoryPhase.BENCHMARKS);
      expect(progress).toBe(0);
    });

    it('progress reflects unique benchmark IDs vs BENCHMARK_CONFIGS', () => {
      const d = freshDashboard();

      // BENCHMARK_CONFIGS has 5 entries
      // Record 2 unique benchmarks
      d.recordBenchmark(mockResult({ benchmarkId: 'S-006' }));
      d.recordBenchmark(mockResult({ benchmarkId: 'S-007' }));

      const { progress } = d.getPhaseProgress(ObservatoryPhase.BENCHMARKS);
      // 2/5 = 40%
      expect(progress).toBe(40);
    });

    it('progress reaches 100 when all benchmarks run', () => {
      const d = freshDashboard();
      for (const cfg of BENCHMARK_CONFIGS) {
        d.recordBenchmark(mockResult({ benchmarkId: cfg.id }));
      }
      const { progress, status } = d.getPhaseProgress(ObservatoryPhase.BENCHMARKS);
      expect(progress).toBe(100);
      expect(status).toBe('complete');
    });

    it('duplicate benchmark IDs do not inflate progress', () => {
      const d = freshDashboard();
      d.recordBenchmark(mockResult({ benchmarkId: 'S-006' }));
      d.recordBenchmark(mockResult({ benchmarkId: 'S-006' }));
      // Still 1/5 = 20%
      const { progress } = d.getPhaseProgress(ObservatoryPhase.BENCHMARKS);
      expect(progress).toBe(20);
    });
  });

  describe('CONTINUOUS_BENCHMARK phase progress', () => {
    it('mirrors BENCHMARKS progress', () => {
      const d = freshDashboard();
      d.recordBenchmark(mockResult({ benchmarkId: 'S-006' }));

      const benchmarks = d.getPhaseProgress(ObservatoryPhase.BENCHMARKS);
      const continuous = d.getPhaseProgress(ObservatoryPhase.CONTINUOUS_BENCHMARK);
      expect(continuous.progress).toBe(benchmarks.progress);
    });
  });

  describe('SCIENTIFIC_DASHBOARD phase progress', () => {
    it('is not_started with 0 results', () => {
      const d = freshDashboard();
      const { status, progress } = d.getPhaseProgress(ObservatoryPhase.SCIENTIFIC_DASHBOARD);
      expect(status).toBe('not_started');
      expect(progress).toBe(0);
    });

    it('is complete with >= 1 benchmark result', () => {
      const d = freshDashboard();
      d.recordBenchmark(mockResult());
      const { status, progress } = d.getPhaseProgress(ObservatoryPhase.SCIENTIFIC_DASHBOARD);
      expect(status).toBe('complete');
      expect(progress).toBe(100);
    });
  });

  describe('KNOWLEDGE_EVOLUTION phase progress', () => {
    it('is not_started with 0 results', () => {
      const d = freshDashboard();
      const { status, progress } = d.getPhaseProgress(ObservatoryPhase.KNOWLEDGE_EVOLUTION);
      expect(status).toBe('not_started');
      expect(progress).toBe(0);
    });

    it('is in_progress with 1 unique date', () => {
      const d = freshDashboard();
      d.recordBenchmark(mockResult({ timestamp: '2026-01-20T12:00:00Z' }));
      const { status, progress } = d.getPhaseProgress(ObservatoryPhase.KNOWLEDGE_EVOLUTION);
      expect(status).toBe('in_progress');
      expect(progress).toBe(33); // 1/3 ≈ 33%
    });

    it('is in_progress with 2 unique dates', () => {
      const d = freshDashboard();
      d.recordBenchmark(mockResult({ timestamp: '2026-01-20T12:00:00Z' }));
      d.recordBenchmark(mockResult({ timestamp: '2026-02-20T12:00:00Z' }));
      const { progress } = d.getPhaseProgress(ObservatoryPhase.KNOWLEDGE_EVOLUTION);
      expect(progress).toBe(67); // 2/3 ≈ 67%
    });

    it('is complete with 3+ unique dates', () => {
      const d = freshDashboard();
      d.recordBenchmark(mockResult({ timestamp: '2026-01-20T12:00:00Z' }));
      d.recordBenchmark(mockResult({ timestamp: '2026-02-20T12:00:00Z' }));
      d.recordBenchmark(mockResult({ timestamp: '2026-03-20T12:00:00Z' }));
      const { status, progress } = d.getPhaseProgress(ObservatoryPhase.KNOWLEDGE_EVOLUTION);
      expect(status).toBe('complete');
      expect(progress).toBe(100);
    });

    it('same date on multiple results counts as one', () => {
      const d = freshDashboard();
      d.recordBenchmark(mockResult({ timestamp: '2026-01-20T12:00:00Z' }));
      d.recordBenchmark(mockResult({ timestamp: '2026-01-20T15:00:00Z' }));
      // Both are 2026-01-20 → only 1 unique date
      const { progress } = d.getPhaseProgress(ObservatoryPhase.KNOWLEDGE_EVOLUTION);
      expect(progress).toBe(33);
    });
  });

  describe('AUTOMATIC_REGRESSION_REPORTS phase progress', () => {
    it('is not_started with 0 metrics entries', () => {
      const d = freshDashboard();
      const { status, progress } = d.getPhaseProgress(ObservatoryPhase.AUTOMATIC_REGRESSION_REPORTS);
      expect(status).toBe('not_started');
      expect(progress).toBe(0);
    });

    it('is in_progress with 1-2 metrics entries', () => {
      const d = freshDashboard();
      d.recordBenchmark(mockResult());
      const { progress } = d.getPhaseProgress(ObservatoryPhase.AUTOMATIC_REGRESSION_REPORTS);
      expect(progress).toBe(33); // 1/3 ≈ 33%
    });

    it('is complete with >= 3 metrics entries', () => {
      const d = freshDashboard();
      d.recordBenchmark(mockResult({ benchmarkId: 'S-006' }));
      d.recordBenchmark(mockResult({ benchmarkId: 'S-007' }));
      d.recordBenchmark(mockResult({ benchmarkId: 'S-008' }));
      const { status, progress } = d.getPhaseProgress(ObservatoryPhase.AUTOMATIC_REGRESSION_REPORTS);
      expect(status).toBe('complete');
      expect(progress).toBe(100);
    });
  });

  describe('registerCorpus', () => {
    it('updates totalCorpusSize in status', () => {
      const d = freshDashboard();
      d.registerCorpus(mockManifest({ corpusId: 'S-001', currentSize: 250 }));
      d.registerCorpus(mockManifest({ corpusId: 'S-002', currentSize: 300 }));

      expect(d.getStatus().totalCorpusSize).toBe(550);
    });

    it('overwrites previous manifest for the same corpusId', () => {
      const d = freshDashboard();
      d.registerCorpus(mockManifest({ corpusId: 'S-001', currentSize: 100 }));
      d.registerCorpus(mockManifest({ corpusId: 'S-001', currentSize: 400 }));

      expect(d.getStatus().totalCorpusSize).toBe(400);
    });
  });

  describe('recordBenchmark', () => {
    it('increments totalBenchmarksRun', () => {
      const d = freshDashboard();
      d.recordBenchmark(mockResult());
      d.recordBenchmark(mockResult());

      expect(d.getStatus().totalBenchmarksRun).toBe(2);
    });

    it('updates lastBenchmarkDate', () => {
      const d = freshDashboard();
      expect(d.getStatus().lastBenchmarkDate).toBeNull();

      d.recordBenchmark(mockResult({ timestamp: '2026-06-01T10:00:00Z' }));
      expect(d.getStatus().lastBenchmarkDate).toBe('2026-06-01T10:00:00Z');

      d.recordBenchmark(mockResult({ timestamp: '2026-07-01T10:00:00Z' }));
      expect(d.getStatus().lastBenchmarkDate).toBe('2026-07-01T10:00:00Z');
    });
  });

  describe('getRegressionAlerts', () => {
    it('returns empty when no regressions', () => {
      const d = freshDashboard();
      d.recordBenchmark(mockResult({ delta: 0.01, previousF1: 0.89 }));
      d.recordBenchmark(mockResult({ delta: undefined, previousF1: undefined }));

      expect(d.getRegressionAlerts()).toEqual([]);
    });

    it('detects regression when delta is negative', () => {
      const d = freshDashboard();
      d.recordBenchmark(
        mockResult({
          benchmarkId: 'S-006',
          delta: -0.03,
          previousF1: 0.90,
          f1: 0.87,
          timestamp: '2026-03-01T10:00:00Z',
        }),
      );

      const alerts: RegressionAlert[] = d.getRegressionAlerts();
      expect(alerts).toHaveLength(1);
      expect(alerts[0]).toEqual({
        benchmarkId: 'S-006',
        delta: -0.03,
        previousF1: 0.90,
        currentF1: 0.87,
        date: '2026-03-01T10:00:00Z',
      });
    });

    it('does not alert when delta >= 0', () => {
      const d = freshDashboard();
      d.recordBenchmark(
        mockResult({
          delta: 0.02,
          previousF1: 0.85,
          f1: 0.87,
        }),
      );

      expect(d.getRegressionAlerts()).toHaveLength(0);
    });

    it('status.regressionAlerts count matches alert array length', () => {
      const d = freshDashboard();
      d.recordBenchmark(mockResult({ delta: -0.01, previousF1: 0.9, f1: 0.89 }));
      d.recordBenchmark(mockResult({ delta: -0.05, previousF1: 0.88, f1: 0.83, benchmarkId: 'S-007' }));

      expect(d.getStatus().regressionAlerts).toBe(2);
    });
  });

  describe('getMetricsHistory', () => {
    it('returns empty array when no benchmarks recorded', () => {
      const d = freshDashboard();
      expect(d.getMetricsHistory()).toEqual([]);
    });

    it('maps each BenchmarkResult to a MetricsHistoryEntry', () => {
      const d = freshDashboard();
      d.recordBenchmark(
        mockResult({
          benchmarkId: 'S-006',
          timestamp: '2026-01-15T10:00:00Z',
          f1: 0.88,
          precision: 0.90,
          recall: 0.86,
          indeterminateRate: 0.05,
        }),
      );

      const history: MetricsHistoryEntry[] = d.getMetricsHistory();
      expect(history).toHaveLength(1);
      expect(history[0]).toEqual({
        date: '2026-01-15T10:00:00Z',
        benchmarkId: 'S-006',
        f1: 0.88,
        precision: 0.90,
        recall: 0.86,
        indeterminateRate: 0.05,
      });
    });
  });

  describe('generateReport', () => {
    it('aggregates status, alerts, and metrics', () => {
      const d = freshDashboard();
      d.registerCorpus(mockManifest({ corpusId: 'S-001', currentSize: 100 }));
      d.recordBenchmark(mockResult({ delta: -0.02, previousF1: 0.90, f1: 0.88 }));

      const report = d.generateReport();

      expect(report.status.totalCorpusSize).toBe(100);
      expect(report.status.totalBenchmarksRun).toBe(1);
      expect(report.alerts).toHaveLength(1);
      expect(report.metrics).toHaveLength(1);
    });
  });

  describe('singleton', () => {
    it('getInstance returns the same instance', () => {
      const a = ObservatoryDashboard.getInstance();
      const b = ObservatoryDashboard.getInstance();
      expect(a).toBe(b);
    });

    it('reset clears all state', () => {
      const d = freshDashboard();
      d.registerCorpus(mockManifest({ corpusId: 'S-001', currentSize: 100 }));
      d.recordBenchmark(mockResult());

      expect(d.getStatus().totalCorpusSize).toBe(100);
      expect(d.getStatus().totalBenchmarksRun).toBe(1);

      d.reset();

      expect(d.getStatus().totalCorpusSize).toBe(0);
      expect(d.getStatus().totalBenchmarksRun).toBe(0);
    });
  });
});