/**
 * UnRobot Observatory — Roadmap Phases 1-6 Infrastructure
 *
 * Central hub that re-exports corpus & benchmark modules and provides
 * the ObservatoryDashboard singleton for tracking overall progress
 * across all six phases.
 */

// ---------------------------------------------------------------------------
// Re-exports
// ---------------------------------------------------------------------------

export {
  type CorpusEntry,
  type CorpusManifest,
  validateEntry,
  computeChecksum,
  computeManifest,
  CORPUS_DEFINITIONS,
  // Vague 3 additions
  CorpusType,
  LLMPSource,
  type V3CorpusManifest,
  type CorpusStatistics,
  type CorpusAnnotation,
  type V3BenchmarkResult,
  validateManifest,
  computeCorpusStats,
  computeSHA256,
  generateCorpusId,
} from './corpusSchema';

export {
  type BenchmarkMetric,
  type BenchmarkConfig,
  type BenchmarkResult,
  type AnalysisOutput,
  BENCHMARK_CONFIGS,
  runBenchmark,
} from './benchmarkFramework';

export {
  type BenchmarkConfig as V3BenchmarkConfig,
  runBenchmark as runV3Benchmark,
} from './benchmarkEngine';

export {
  type RegressionReport,
  detectRegressions,
  formatRegressionReport,
} from './observatoryStore';

export {
  type ContinuousBenchmarkConfig,
  type ContinuousBenchmarkReport,
  type Trend,
  runContinuousBenchmark,
  runQuickValidation,
} from './continuousBenchmark';

export {
  type DashboardSnapshot,
  generateDashboardSnapshot,
  compareSnapshots,
  formatDashboardSummary,
} from './scientificDashboard';

export {
  type KnowledgeEvolutionPoint,
  type EvolutionSummary,
  type EvolutionTrend,
  type ChangeType,
  captureKnowledgeSnapshot,
  computeEvolutionSummary,
} from './knowledgeEvolution';

export {
  type EvolutionViewTab,
  useKnowledgeEvolutionStore,
} from './knowledgeEvolutionStore';

export {
  type AutoRegressionReport,
  generateAutoRegressionReport,
} from './autoRegressionReport';

export {
  type ReportFilter,
  useRegressionReportStore,
} from './regressionReportStore';

export {
  type CalibrationSample,
  type MetricCalibrationResult,
  type CalibrationReport,
  type MetricDistribution as CalibrationMetricDistribution,
  computeDistribution,
  computeSeparation,
  findOptimalThreshold,
  runCalibration,
  generateThresholdOverrides,
} from './calibrationEngine';

// Import for internal use (types only where possible, values when needed)
import type { CorpusManifest } from './corpusSchema';
import type { BenchmarkResult } from './benchmarkFramework';
import { CORPUS_DEFINITIONS } from './corpusSchema';
import { BENCHMARK_CONFIGS } from './benchmarkFramework';

// ---------------------------------------------------------------------------
// 1. ObservatoryPhase enum
// ---------------------------------------------------------------------------

export enum ObservatoryPhase {
  DATASETS = 'DATASETS',
  BENCHMARKS = 'BENCHMARKS',
  CONTINUOUS_BENCHMARK = 'CONTINUOUS_BENCHMARK',
  SCIENTIFIC_DASHBOARD = 'SCIENTIFIC_DASHBOARD',
  KNOWLEDGE_EVOLUTION = 'KNOWLEDGE_EVOLUTION',
  AUTOMATIC_REGRESSION_REPORTS = 'AUTOMATIC_REGRESSION_REPORTS',
}

// ---------------------------------------------------------------------------
// 2. ObservatoryStatus interface
// ---------------------------------------------------------------------------

export interface ObservatoryStatus {
  phases: Record<
    ObservatoryPhase,
    {
      status: 'not_started' | 'in_progress' | 'complete';
      progress: number; // 0-100
      lastUpdated: string;
    }
  >;
  totalCorpusSize: number;
  totalBenchmarksRun: number;
  lastBenchmarkDate: string | null;
  regressionAlerts: number;
}

// ---------------------------------------------------------------------------
// 3. Regression alert type
// ---------------------------------------------------------------------------

export interface RegressionAlert {
  benchmarkId: string;
  delta: number;
  previousF1: number;
  currentF1: number;
  date: string;
}

// ---------------------------------------------------------------------------
// 4. Metrics history entry
// ---------------------------------------------------------------------------

export interface MetricsHistoryEntry {
  date: string;
  benchmarkId: string;
  f1: number;
  precision: number;
  recall: number;
  indeterminateRate: number;
}

// ---------------------------------------------------------------------------
// 5. ObservatoryDashboard class (singleton)
// ---------------------------------------------------------------------------

export class ObservatoryDashboard {
  private static _instance: ObservatoryDashboard | null = null;

  /** Registered corpus manifests keyed by corpusId. */
  private corpora: Map<string, CorpusManifest> = new Map();

  /** Recorded benchmark results (append-only). */
  private benchmarkResults: BenchmarkResult[] = [];

  private constructor() {}

  /** Get the singleton instance. */
  static getInstance(): ObservatoryDashboard {
    if (!ObservatoryDashboard._instance) {
      ObservatoryDashboard._instance = new ObservatoryDashboard();
    }
    return ObservatoryDashboard._instance;
  }

  /** Reset all internal state (useful for testing). */
  reset(): void {
    this.corpora.clear();
    this.benchmarkResults = [];
  }

  // -----------------------------------------------------------------------
  // Public API
  // -----------------------------------------------------------------------

  /** Return a snapshot of the current observatory status. */
  getStatus(): ObservatoryStatus {
    const now = new Date().toISOString();

    return {
      phases: {
        [ObservatoryPhase.DATASETS]: this.getPhaseProgress(ObservatoryPhase.DATASETS),
        [ObservatoryPhase.BENCHMARKS]: this.getPhaseProgress(ObservatoryPhase.BENCHMARKS),
        [ObservatoryPhase.CONTINUOUS_BENCHMARK]: this.getPhaseProgress(ObservatoryPhase.CONTINUOUS_BENCHMARK),
        [ObservatoryPhase.SCIENTIFIC_DASHBOARD]: this.getPhaseProgress(ObservatoryPhase.SCIENTIFIC_DASHBOARD),
        [ObservatoryPhase.KNOWLEDGE_EVOLUTION]: this.getPhaseProgress(ObservatoryPhase.KNOWLEDGE_EVOLUTION),
        [ObservatoryPhase.AUTOMATIC_REGRESSION_REPORTS]: this.getPhaseProgress(ObservatoryPhase.AUTOMATIC_REGRESSION_REPORTS),
      },
      totalCorpusSize: this.computeTotalCorpusSize(),
      totalBenchmarksRun: this.benchmarkResults.length,
      lastBenchmarkDate: this.computeLastBenchmarkDate(),
      regressionAlerts: this.getRegressionAlerts().length,
    };
  }

  /** Register (or update) a corpus manifest. */
  registerCorpus(manifest: CorpusManifest): void {
    this.corpora.set(manifest.corpusId, manifest);
  }

  /** Record a new benchmark result. */
  recordBenchmark(result: BenchmarkResult): void {
    this.benchmarkResults.push(result);
  }

  /** Return all regression alerts (benchmarks where F1 decreased). */
  getRegressionAlerts(): RegressionAlert[] {
    const alerts: RegressionAlert[] = [];
    for (const r of this.benchmarkResults) {
      if (r.delta !== undefined && r.delta < 0 && r.previousF1 !== undefined) {
        alerts.push({
          benchmarkId: r.benchmarkId,
          delta: r.delta,
          previousF1: r.previousF1,
          currentF1: r.f1,
          date: r.timestamp,
        });
      }
    }
    return alerts;
  }

  /** Return the full metrics history derived from recorded benchmark results. */
  getMetricsHistory(): MetricsHistoryEntry[] {
    return this.benchmarkResults.map((r) => ({
      date: r.timestamp,
      benchmarkId: r.benchmarkId,
      f1: r.f1,
      precision: r.precision,
      recall: r.recall,
      indeterminateRate: r.indeterminateRate,
    }));
  }

  /** Generate a comprehensive report aggregating status, alerts, and metrics. */
  generateReport(): {
    status: ObservatoryStatus;
    alerts: RegressionAlert[];
    metrics: MetricsHistoryEntry[];
  } {
    return {
      status: this.getStatus(),
      alerts: this.getRegressionAlerts(),
      metrics: this.getMetricsHistory(),
    };
  }

  /** Compute progress information for a specific phase. */
  getPhaseProgress(
    phase: ObservatoryPhase,
  ): { status: 'not_started' | 'in_progress' | 'complete'; progress: number; lastUpdated: string } {
    const now = new Date().toISOString();

    switch (phase) {
      case ObservatoryPhase.DATASETS: {
        let totalCurrent = 0;
        let totalTarget = 0;
        for (const def of CORPUS_DEFINITIONS) {
          totalTarget += def.targetSize;
          const manifest = this.corpora.get(def.corpusId);
          totalCurrent += manifest ? manifest.currentSize : 0;
        }
        const progress = totalTarget > 0 ? Math.min(Math.round((totalCurrent / totalTarget) * 100), 100) : 0;
        return {
          status: progress === 0 ? 'not_started' : progress === 100 ? 'complete' : 'in_progress',
          progress,
          lastUpdated: now,
        };
      }

      case ObservatoryPhase.BENCHMARKS:
      case ObservatoryPhase.CONTINUOUS_BENCHMARK: {
        const uniqueBenchmarks = new Set(this.benchmarkResults.map((r) => r.benchmarkId));
        const progress =
          BENCHMARK_CONFIGS.length > 0
            ? Math.min(Math.round((uniqueBenchmarks.size / BENCHMARK_CONFIGS.length) * 100), 100)
            : 0;
        return {
          status: progress === 0 ? 'not_started' : progress === 100 ? 'complete' : 'in_progress',
          progress,
          lastUpdated: now,
        };
      }

      case ObservatoryPhase.SCIENTIFIC_DASHBOARD: {
        const hasResults = this.benchmarkResults.length >= 1;
        return {
          status: hasResults ? 'complete' : 'not_started',
          progress: hasResults ? 100 : 0,
          lastUpdated: now,
        };
      }

      case ObservatoryPhase.KNOWLEDGE_EVOLUTION: {
        const uniqueDates = new Set(
          this.benchmarkResults.map((r) => r.timestamp.split('T')[0]),
        );
        const count = uniqueDates.size;
        let progress: number;
        if (count >= 3) {
          progress = 100;
        } else if (count === 0) {
          progress = 0;
        } else {
          progress = Math.round((count / 3) * 100);
        }
        return {
          status: progress === 0 ? 'not_started' : progress === 100 ? 'complete' : 'in_progress',
          progress,
          lastUpdated: now,
        };
      }

      case ObservatoryPhase.AUTOMATIC_REGRESSION_REPORTS: {
        const historyLength = this.getMetricsHistory().length;
        let progress: number;
        if (historyLength >= 3) {
          progress = 100;
        } else if (historyLength === 0) {
          progress = 0;
        } else {
          progress = Math.round((historyLength / 3) * 100);
        }
        return {
          status: progress === 0 ? 'not_started' : progress === 100 ? 'complete' : 'in_progress',
          progress,
          lastUpdated: now,
        };
      }

      default:
        return { status: 'not_started' as const, progress: 0, lastUpdated: now };
    }
  }

  // -----------------------------------------------------------------------
  // Private helpers
  // -----------------------------------------------------------------------

  private computeTotalCorpusSize(): number {
    let total = 0;
    for (const manifest of this.corpora.values()) {
      total += manifest.currentSize;
    }
    return total;
  }

  private computeLastBenchmarkDate(): string | null {
    if (this.benchmarkResults.length === 0) return null;
    return this.benchmarkResults[this.benchmarkResults.length - 1].timestamp;
  }
}

// ---------------------------------------------------------------------------
// Singleton export
// ---------------------------------------------------------------------------

export const observatoryDashboard = ObservatoryDashboard.getInstance();