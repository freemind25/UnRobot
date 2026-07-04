/**
 * Observatory Phase 4 — Dashboard Store (Zustand)
 *
 * Reactive state management for the Scientific Dashboard.
 * Bridges pure functions from scientificDashboard.ts with React components.
 */

import { create } from "zustand";
import type { V3BenchmarkResult, V3CorpusManifest } from "./corpusSchema";
import {
  generateDashboardSnapshot,
  compareSnapshots,
  type DashboardSnapshot,
  type MetricDelta,
} from "./scientificDashboard";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type DashboardTab = "overview" | "llm" | "domains" | "timeline";

export interface DashboardState {
  /** Benchmark history (V3 results) */
  benchmarkHistory: V3BenchmarkResult[];
  /** Corpus manifests for metadata */
  manifests: V3CorpusManifest[];
  /** Current computed snapshot */
  snapshot: DashboardSnapshot;
  /** Previous snapshot for comparison */
  previousSnapshot: DashboardSnapshot | null;
  /** Deltas between current and previous */
  deltas: MetricDelta[];
  /** Active sub-tab */
  activeTab: DashboardTab;
  /** Whether the dashboard has been initialized */
  initialized: boolean;
  /** Last error, if any */
  error: string | null;
}

export interface DashboardActions {
  /** Add benchmark results and recompute snapshot */
  addBenchmarkResults: (results: V3BenchmarkResult[]) => void;
  /** Set manifests */
  setManifests: (manifests: V3CorpusManifest[]) => void;
  /** Replace full benchmark history (e.g. load from storage) */
  setBenchmarkHistory: (history: V3BenchmarkResult[]) => void;
  /** Switch active sub-tab */
  setActiveTab: (tab: DashboardTab) => void;
  /** Force recompute snapshot from current data */
  refresh: () => void;
  /** Reset to initial state */
  reset: () => void;
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

const EMPTY_SNAPSHOT: DashboardSnapshot = {
  timestamp: new Date().toISOString(),
  version: "inconnue",
  overall: { f1Score: 0, precision: 0, recall: 0, indeterminateRate: 0, totalSamples: 0 },
  byLLM: {},
  byDomain: {},
  byLength: {},
  metricsTimeline: [],
  topRegressions: [],
};

export const useDashboardStore = create<DashboardState & DashboardActions>((set, get) => ({
  // --- State ---
  benchmarkHistory: [],
  manifests: [],
  snapshot: EMPTY_SNAPSHOT,
  previousSnapshot: null,
  deltas: [],
  activeTab: "overview",
  initialized: false,
  error: null,

  // --- Actions ---
  addBenchmarkResults: (results) => {
    const { benchmarkHistory, manifests, snapshot } = get();
    const newHistory = [...benchmarkHistory, ...results];

    const newSnapshot = generateDashboardSnapshot(newHistory, manifests);
    const newDeltas = snapshot.version !== "inconnue"
      ? compareSnapshots(snapshot, newSnapshot)
      : [];

    set({
      benchmarkHistory: newHistory,
      previousSnapshot: snapshot.version !== "inconnue" ? snapshot : null,
      snapshot: newSnapshot,
      deltas: newDeltas,
      initialized: true,
      error: null,
    });
  },

  setManifests: (manifests) => {
    const { benchmarkHistory } = get();
    const snapshot = generateDashboardSnapshot(benchmarkHistory, manifests);
    set({ manifests, snapshot });
  },

  setBenchmarkHistory: (history) => {
    const { manifests } = get();
    const snapshot = generateDashboardSnapshot(history, manifests);
    set({
      benchmarkHistory: history,
      snapshot,
      previousSnapshot: null,
      deltas: [],
      initialized: history.length > 0,
    });
  },

  setActiveTab: (tab) => set({ activeTab: tab }),

  refresh: () => {
    const { benchmarkHistory, manifests } = get();
    const snapshot = generateDashboardSnapshot(benchmarkHistory, manifests);
    set({ snapshot });
  },

  reset: () =>
    set({
      benchmarkHistory: [],
      manifests: [],
      snapshot: EMPTY_SNAPSHOT,
      previousSnapshot: null,
      deltas: [],
      activeTab: "overview",
      initialized: false,
      error: null,
    }),
}));