/**
 * Tests for Observatory Phase 5 — Knowledge Evolution Store
 *
 * Unit tests for the Zustand store (knowledgeEvolutionStore.ts).
 * Tests state management without React rendering.
 */

import { describe, it, expect, beforeEach } from "vitest";
import { useKnowledgeEvolutionStore } from "../knowledgeEvolutionStore";
import type { KnowledgeEvolutionPoint } from "../knowledgeEvolution";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makePoint(overrides: Partial<KnowledgeEvolutionPoint> & { version: string }): KnowledgeEvolutionPoint {
  return {
    timestamp: new Date().toISOString(),
    patternCount: 42,
    thresholdCount: 15,
    metricCount: 8,
    changes: [],
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("knowledgeEvolutionStore", () => {
  beforeEach(() => {
    // Reset store before each test
    useKnowledgeEvolutionStore.getState().reset();
  });

  // --- Initial state ---
  describe("initial state", () => {
    it("starts with empty evolutionPoints", () => {
      const { evolutionPoints } = useKnowledgeEvolutionStore.getState();
      expect(evolutionPoints).toEqual([]);
    });

    it("starts with hasData = false", () => {
      const { hasData } = useKnowledgeEvolutionStore.getState();
      expect(hasData).toBe(false);
    });

    it("starts with activeTab = 'overview'", () => {
      const { activeTab } = useKnowledgeEvolutionStore.getState();
      expect(activeTab).toBe("overview");
    });

    it("starts with error = null", () => {
      const { error } = useKnowledgeEvolutionStore.getState();
      expect(error).toBeNull();
    });

    it("starts with empty summary", () => {
      const { summary } = useKnowledgeEvolutionStore.getState();
      expect(summary.totalPatterns).toBe(0);
      expect(summary.totalThresholds).toBe(0);
      expect(summary.totalMetrics).toBe(0);
      expect(summary.trend).toBe("stable");
      expect(summary.mostChangedArea).toBe("aucune");
      expect(summary.evolutionPoints).toEqual([]);
    });
  });

  // --- setEvolutionPoints ---
  describe("setEvolutionPoints", () => {
    it("sets points and computes summary", () => {
      const points = [
        makePoint({ version: "1.0.0", patternCount: 10, thresholdCount: 5, metricCount: 3 }),
        makePoint({ version: "1.1.0", patternCount: 15, thresholdCount: 5, metricCount: 3 }),
      ];

      useKnowledgeEvolutionStore.getState().setEvolutionPoints(points);

      const { evolutionPoints, summary, hasData } = useKnowledgeEvolutionStore.getState();
      expect(evolutionPoints).toHaveLength(2);
      expect(hasData).toBe(true);
      expect(summary.totalPatterns).toBe(15); // latest
      expect(summary.totalThresholds).toBe(5);
      expect(summary.totalMetrics).toBe(3);
    });

    it("detects expanding trend when all counters grow", () => {
      const points = [
        makePoint({ version: "1.0.0", patternCount: 10, thresholdCount: 5, metricCount: 3 }),
        makePoint({ version: "2.0.0", patternCount: 20, thresholdCount: 10, metricCount: 6 }),
      ];

      useKnowledgeEvolutionStore.getState().setEvolutionPoints(points);

      const { summary } = useKnowledgeEvolutionStore.getState();
      expect(summary.trend).toBe("expanding");
    });

    it("detects contracting trend when counters shrink", () => {
      const points = [
        makePoint({ version: "1.0.0", patternCount: 20, thresholdCount: 10, metricCount: 6 }),
        makePoint({ version: "2.0.0", patternCount: 10, thresholdCount: 5, metricCount: 3 }),
      ];

      useKnowledgeEvolutionStore.getState().setEvolutionPoints(points);

      const { summary } = useKnowledgeEvolutionStore.getState();
      expect(summary.trend).toBe("contracting");
    });

    it("detects stable trend when counters are equal", () => {
      const points = [
        makePoint({ version: "1.0.0", patternCount: 10, thresholdCount: 5, metricCount: 3 }),
        makePoint({ version: "2.0.0", patternCount: 10, thresholdCount: 5, metricCount: 3 }),
      ];

      useKnowledgeEvolutionStore.getState().setEvolutionPoints(points);

      const { summary } = useKnowledgeEvolutionStore.getState();
      expect(summary.trend).toBe("stable");
    });

    it("replaces existing points entirely", () => {
      useKnowledgeEvolutionStore.getState().setEvolutionPoints([
        makePoint({ version: "1.0.0", patternCount: 10, thresholdCount: 5, metricCount: 3 }),
      ]);

      useKnowledgeEvolutionStore.getState().setEvolutionPoints([
        makePoint({ version: "3.0.0", patternCount: 30, thresholdCount: 15, metricCount: 9 }),
      ]);

      const { evolutionPoints } = useKnowledgeEvolutionStore.getState();
      expect(evolutionPoints).toHaveLength(1);
      expect(evolutionPoints[0].version).toBe("3.0.0");
    });

    it("sets hasData = false for empty array", () => {
      useKnowledgeEvolutionStore.getState().setEvolutionPoints([]);

      const { hasData } = useKnowledgeEvolutionStore.getState();
      expect(hasData).toBe(false);
    });

    it("clears error on setEvolutionPoints", () => {
      // First cause an error (if possible), then override
      useKnowledgeEvolutionStore.getState().setEvolutionPoints([
        makePoint({ version: "1.0.0" }),
      ]);

      const { error } = useKnowledgeEvolutionStore.getState();
      expect(error).toBeNull();
    });
  });

  // --- setActiveTab ---
  describe("setActiveTab", () => {
    it("changes activeTab to 'timeline'", () => {
      useKnowledgeEvolutionStore.getState().setActiveTab("timeline");
      expect(useKnowledgeEvolutionStore.getState().activeTab).toBe("timeline");
    });

    it("changes activeTab to 'changes'", () => {
      useKnowledgeEvolutionStore.getState().setActiveTab("changes");
      expect(useKnowledgeEvolutionStore.getState().activeTab).toBe("changes");
    });

    it("changes activeTab back to 'overview'", () => {
      useKnowledgeEvolutionStore.getState().setActiveTab("timeline");
      useKnowledgeEvolutionStore.getState().setActiveTab("overview");
      expect(useKnowledgeEvolutionStore.getState().activeTab).toBe("overview");
    });
  });

  // --- reset ---
  describe("reset", () => {
    it("clears all state back to initial", () => {
      useKnowledgeEvolutionStore.getState().setEvolutionPoints([
        makePoint({ version: "1.0.0", patternCount: 50, thresholdCount: 20, metricCount: 10 }),
        makePoint({ version: "2.0.0", patternCount: 60, thresholdCount: 22, metricCount: 12 }),
      ]);
      useKnowledgeEvolutionStore.getState().setActiveTab("changes");

      useKnowledgeEvolutionStore.getState().reset();

      const state = useKnowledgeEvolutionStore.getState();
      expect(state.evolutionPoints).toEqual([]);
      expect(state.summary.totalPatterns).toBe(0);
      expect(state.hasData).toBe(false);
      expect(state.activeTab).toBe("overview");
      expect(state.error).toBeNull();
    });
  });

  // --- Summary enrichment ---
  describe("summary changes", () => {
    it("enriches points with detected changes between versions", () => {
      const points = [
        makePoint({ version: "1.0.0", patternCount: 10, thresholdCount: 5, metricCount: 3 }),
        makePoint({ version: "2.0.0", patternCount: 15, thresholdCount: 7, metricCount: 3 }),
      ];

      useKnowledgeEvolutionStore.getState().setEvolutionPoints(points);

      const { summary } = useKnowledgeEvolutionStore.getState();
      // The second point should have changes detected
      const enriched = summary.evolutionPoints;
      expect(enriched[0].changes).toHaveLength(0); // first point has no previous
      expect(enriched[1].changes.length).toBeGreaterThan(0); // second point should detect pattern & threshold changes
    });

    it("identifies most changed area correctly", () => {
      const points = [
        makePoint({ version: "1.0.0", patternCount: 10, thresholdCount: 5, metricCount: 3 }),
        makePoint({ version: "2.0.0", patternCount: 20, thresholdCount: 6, metricCount: 4 }),
      ];

      useKnowledgeEvolutionStore.getState().setEvolutionPoints(points);

      const { summary } = useKnowledgeEvolutionStore.getState();
      // Patterns changed by 10, thresholds by 1, metrics by 1
      // So "patterns" should be most changed
      expect(summary.mostChangedArea).toBe("patterns");
    });
  });

  // --- captureSnapshot (integration with knowledgeEvolution.ts) ---
  describe("captureSnapshot", () => {
    it("captures a snapshot and appends it to points", () => {
      useKnowledgeEvolutionStore.getState().captureSnapshot("2.2.0");

      const { evolutionPoints, hasData } = useKnowledgeEvolutionStore.getState();
      expect(evolutionPoints).toHaveLength(1);
      expect(evolutionPoints[0].version).toBe("2.2.0");
      expect(hasData).toBe(true);
    });

    it("captures multiple snapshots in order", () => {
      useKnowledgeEvolutionStore.getState().captureSnapshot("2.0.0");
      useKnowledgeEvolutionStore.getState().captureSnapshot("2.1.0");
      useKnowledgeEvolutionStore.getState().captureSnapshot("2.2.0");

      const { evolutionPoints } = useKnowledgeEvolutionStore.getState();
      expect(evolutionPoints).toHaveLength(3);
      expect(evolutionPoints[0].version).toBe("2.0.0");
      expect(evolutionPoints[1].version).toBe("2.1.0");
      expect(evolutionPoints[2].version).toBe("2.2.0");
    });

    it("captures snapshots with real pattern/metric counts from registry", () => {
      useKnowledgeEvolutionStore.getState().captureSnapshot("2.2.0");

      const { evolutionPoints, summary } = useKnowledgeEvolutionStore.getState();
      const point = evolutionPoints[0];

      // Real counts from the knowledge registry (must be > 0 for a populated registry)
      expect(point.patternCount).toBeGreaterThan(0);
      expect(point.metricCount).toBeGreaterThan(0);

      // Summary should reflect the same
      expect(summary.totalPatterns).toBe(point.patternCount);
      expect(summary.totalMetrics).toBe(point.metricCount);
    });

    it("computes summary after capture", () => {
      useKnowledgeEvolutionStore.getState().captureSnapshot("2.0.0");

      const { summary } = useKnowledgeEvolutionStore.getState();
      // With only 1 point, trend should be stable
      expect(summary.trend).toBe("stable");
      expect(summary.totalPatterns).toBeGreaterThan(0);
    });
  });
});