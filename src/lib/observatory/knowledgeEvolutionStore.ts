/**
 * Observatory Phase 5 — Knowledge Evolution Store (Zustand)
 *
 * Reactive state management for the Knowledge Evolution panel.
 * Captures snapshots of linguistic knowledge state and computes
 * evolution trends (patterns, thresholds, metrics) over time.
 *
 * The store is decoupled from the knowledge registry at init time —
 * snapshots are captured on demand or injected programmatically (e.g. from CI).
 */

import { create } from "zustand";
import {
  captureKnowledgeSnapshot,
  computeEvolutionSummary,
  type KnowledgeEvolutionPoint,
  type EvolutionSummary,
  type EvolutionTrend,
  type ChangeType,
  type KnowledgeChange,
} from "./knowledgeEvolution";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type EvolutionViewTab = "overview" | "timeline" | "changes";

export interface KnowledgeEvolutionState {
  /** All captured evolution points (append-only) */
  evolutionPoints: KnowledgeEvolutionPoint[];
  /** Computed summary (derived from points) */
  summary: EvolutionSummary;
  /** Which sub-tab is active in the panel */
  activeTab: EvolutionViewTab;
  /** Whether at least one snapshot has been captured */
  hasData: boolean;
  /** Last error */
  error: string | null;
}

export interface KnowledgeEvolutionActions {
  /**
   * Capture a new knowledge snapshot at the given version and append it.
   * Recomputes the evolution summary automatically.
   */
  captureSnapshot: (version: string) => void;

  /**
   * Inject pre-built evolution points (e.g. loaded from localStorage or CI).
   * Replaces the current history entirely.
   */
  setEvolutionPoints: (points: KnowledgeEvolutionPoint[]) => void;

  /** Switch active sub-tab */
  setActiveTab: (tab: EvolutionViewTab) => void;

  /** Clear all data */
  reset: () => void;
}

// ---------------------------------------------------------------------------
// Empty summary (matches computeEvolutionSummary([]))
// ---------------------------------------------------------------------------

const EMPTY_SUMMARY: EvolutionSummary = {
  totalPatterns: 0,
  totalThresholds: 0,
  totalMetrics: 0,
  evolutionPoints: [],
  trend: "stable",
  mostChangedArea: "aucune",
};

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export const useKnowledgeEvolutionStore = create<
  KnowledgeEvolutionState & KnowledgeEvolutionActions
>((set, get) => ({
  // --- State ---
  evolutionPoints: [],
  summary: EMPTY_SUMMARY,
  activeTab: "overview",
  hasData: false,
  error: null,

  // --- Actions ---

  captureSnapshot: (version: string) => {
    try {
      const point = captureKnowledgeSnapshot(version);
      const newPoints = [...get().evolutionPoints, point];
      const summary = computeEvolutionSummary(newPoints);

      set({
        evolutionPoints: newPoints,
        summary,
        hasData: true,
        error: null,
      });
    } catch (err) {
      set({
        error:
          err instanceof Error ? err.message : "Erreur lors de la capture du snapshot",
      });
    }
  },

  setEvolutionPoints: (points: KnowledgeEvolutionPoint[]) => {
    const summary = computeEvolutionSummary(points);
    set({
      evolutionPoints: points,
      summary,
      hasData: points.length > 0,
      error: null,
    });
  },

  setActiveTab: (tab: EvolutionViewTab) => set({ activeTab: tab }),

  reset: () =>
    set({
      evolutionPoints: [],
      summary: EMPTY_SUMMARY,
      activeTab: "overview",
      hasData: false,
      error: null,
    }),
}));