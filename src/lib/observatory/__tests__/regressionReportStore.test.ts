/**
 * Tests for Observatory Phase 6 — Regression Report Store
 *
 * Unit tests for the Zustand store (regressionReportStore.ts).
 * Tests state management, filtering, selection, and removal.
 */

import { describe, it, expect, beforeEach } from "vitest";
import { useRegressionReportStore } from "../regressionReportStore";
import type { AutoRegressionReport } from "../autoRegressionReport";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeReport(overrides: Partial<AutoRegressionReport> & { id: string }): AutoRegressionReport {
  return {
    generatedAt: new Date().toISOString(),
    version: "2.0.0",
    previousVersion: "1.0.0",
    status: "pass",
    executiveSummary: "Rapport de test",
    sections: [
      { title: "Métriques globales", content: "F1 Score: 85%" },
      { title: "Recommandations", content: "Aucune action requise." },
    ],
    metadata: {
      totalSamples: 100,
      duration: 42,
      f1Delta: 0.02,
      regressionCount: 0,
    },
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("regressionReportStore", () => {
  beforeEach(() => {
    useRegressionReportStore.getState().reset();
  });

  // --- Initial state ---
  describe("initial state", () => {
    it("starts with empty reports array", () => {
      const { reports } = useRegressionReportStore.getState();
      expect(reports).toEqual([]);
    });

    it("starts with hasData = false", () => {
      const { hasData } = useRegressionReportStore.getState();
      expect(hasData).toBe(false);
    });

    it("starts with selectedReportId = null", () => {
      const { selectedReportId } = useRegressionReportStore.getState();
      expect(selectedReportId).toBeNull();
    });

    it("starts with filter = 'all'", () => {
      const { filter } = useRegressionReportStore.getState();
      expect(filter).toBe("all");
    });

    it("starts with error = null", () => {
      const { error } = useRegressionReportStore.getState();
      expect(error).toBeNull();
    });
  });

  // --- addReport ---
  describe("addReport", () => {
    it("adds a report and sets hasData = true", () => {
      const report = makeReport({ id: "r1", version: "1.0.0" });
      useRegressionReportStore.getState().addReport(report);

      const { reports, hasData } = useRegressionReportStore.getState();
      expect(reports).toHaveLength(1);
      expect(reports[0].id).toBe("r1");
      expect(hasData).toBe(true);
    });

    it("prepends new reports (newest first)", () => {
      useRegressionReportStore.getState().addReport(makeReport({ id: "r1", version: "1.0.0" }));
      useRegressionReportStore.getState().addReport(makeReport({ id: "r2", version: "2.0.0" }));
      useRegressionReportStore.getState().addReport(makeReport({ id: "r3", version: "3.0.0" }));

      const { reports } = useRegressionReportStore.getState();
      expect(reports[0].id).toBe("r3");
      expect(reports[1].id).toBe("r2");
      expect(reports[2].id).toBe("r1");
    });

    it("clears error on addReport", () => {
      // Error can't be set directly in this store, but ensure null stays null
      useRegressionReportStore.getState().addReport(makeReport({ id: "r1" }));
      const { error } = useRegressionReportStore.getState();
      expect(error).toBeNull();
    });
  });

  // --- setReports ---
  describe("setReports", () => {
    it("replaces all reports", () => {
      useRegressionReportStore.getState().addReport(makeReport({ id: "old" }));
      useRegressionReportStore.getState().setReports([
        makeReport({ id: "a" }),
        makeReport({ id: "b" }),
      ]);

      const { reports } = useRegressionReportStore.getState();
      expect(reports).toHaveLength(2);
      expect(reports[0].id).toBe("a");
    });

    it("sets hasData = false for empty array", () => {
      useRegressionReportStore.getState().setReports([]);
      const { hasData } = useRegressionReportStore.getState();
      expect(hasData).toBe(false);
    });

    it("sets hasData = true for non-empty array", () => {
      useRegressionReportStore.getState().setReports([makeReport({ id: "x" })]);
      const { hasData } = useRegressionReportStore.getState();
      expect(hasData).toBe(true);
    });
  });

  // --- selectReport ---
  describe("selectReport", () => {
    it("selects a report by ID", () => {
      useRegressionReportStore.getState().addReport(makeReport({ id: "r1" }));
      useRegressionReportStore.getState().selectReport("r1");

      expect(useRegressionReportStore.getState().selectedReportId).toBe("r1");
    });

    it("deselects with null", () => {
      useRegressionReportStore.getState().addReport(makeReport({ id: "r1" }));
      useRegressionReportStore.getState().selectReport("r1");
      useRegressionReportStore.getState().selectReport(null);

      expect(useRegressionReportStore.getState().selectedReportId).toBeNull();
    });
  });

  // --- setFilter ---
  describe("setFilter", () => {
    it("sets filter to 'pass'", () => {
      useRegressionReportStore.getState().setFilter("pass");
      expect(useRegressionReportStore.getState().filter).toBe("pass");
    });

    it("sets filter to 'fail'", () => {
      useRegressionReportStore.getState().setFilter("fail");
      expect(useRegressionReportStore.getState().filter).toBe("fail");
    });

    it("sets filter to 'warning'", () => {
      useRegressionReportStore.getState().setFilter("warning");
      expect(useRegressionReportStore.getState().filter).toBe("warning");
    });

    it("sets filter back to 'all'", () => {
      useRegressionReportStore.getState().setFilter("fail");
      useRegressionReportStore.getState().setFilter("all");
      expect(useRegressionReportStore.getState().filter).toBe("all");
    });
  });

  // --- removeReport ---
  describe("removeReport", () => {
    it("removes a report by ID", () => {
      useRegressionReportStore.getState().addReport(makeReport({ id: "r1" }));
      useRegressionReportStore.getState().addReport(makeReport({ id: "r2" }));
      useRegressionReportStore.getState().addReport(makeReport({ id: "r3" }));

      useRegressionReportStore.getState().removeReport("r2");

      const { reports } = useRegressionReportStore.getState();
      expect(reports).toHaveLength(2);
      expect(reports.find((r) => r.id === "r2")).toBeUndefined();
    });

    it("sets hasData = false when last report removed", () => {
      useRegressionReportStore.getState().addReport(makeReport({ id: "r1" }));
      useRegressionReportStore.getState().removeReport("r1");

      const { hasData, reports } = useRegressionReportStore.getState();
      expect(hasData).toBe(false);
      expect(reports).toHaveLength(0);
    });

    it("clears selectedReportId if the removed report was selected", () => {
      useRegressionReportStore.getState().addReport(makeReport({ id: "r1" }));
      useRegressionReportStore.getState().selectReport("r1");
      useRegressionReportStore.getState().removeReport("r1");

      expect(useRegressionReportStore.getState().selectedReportId).toBeNull();
    });

    it("keeps selectedReportId if a different report is removed", () => {
      useRegressionReportStore.getState().addReport(makeReport({ id: "r1" }));
      useRegressionReportStore.getState().addReport(makeReport({ id: "r2" }));
      useRegressionReportStore.getState().selectReport("r1");
      useRegressionReportStore.getState().removeReport("r2");

      expect(useRegressionReportStore.getState().selectedReportId).toBe("r1");
    });

    it("does nothing if ID not found", () => {
      useRegressionReportStore.getState().addReport(makeReport({ id: "r1" }));
      useRegressionReportStore.getState().removeReport("nonexistent");

      const { reports } = useRegressionReportStore.getState();
      expect(reports).toHaveLength(1);
    });
  });

  // --- reset ---
  describe("reset", () => {
    it("clears all state back to initial", () => {
      useRegressionReportStore.getState().addReport(makeReport({ id: "r1", status: "fail" }));
      useRegressionReportStore.getState().addReport(makeReport({ id: "r2", status: "warning" }));
      useRegressionReportStore.getState().selectReport("r1");
      useRegressionReportStore.getState().setFilter("fail");

      useRegressionReportStore.getState().reset();

      const state = useRegressionReportStore.getState();
      expect(state.reports).toEqual([]);
      expect(state.selectedReportId).toBeNull();
      expect(state.filter).toBe("all");
      expect(state.hasData).toBe(false);
      expect(state.error).toBeNull();
    });
  });

  // --- Practical scenario ---
  describe("practical scenario", () => {
    it("supports full lifecycle: add → filter → select → remove → reset", () => {
      const store = useRegressionReportStore;

      // Add 3 reports with different statuses
      store.getState().addReport(makeReport({ id: "p1", status: "pass", version: "1.0.0" }));
      store.getState().addReport(makeReport({ id: "w1", status: "warning", version: "1.1.0" }));
      store.getState().addReport(makeReport({ id: "f1", status: "fail", version: "2.0.0" }));

      // 3 reports total
      expect(store.getState().reports).toHaveLength(3);

      // Filter to fail only
      store.getState().setFilter("fail");
      // (filtering is done in the component, not the store — store just stores the filter)
      expect(store.getState().filter).toBe("fail");

      // Select a report
      store.getState().selectReport("f1");
      expect(store.getState().selectedReportId).toBe("f1");

      // Remove the warning report
      store.getState().removeReport("w1");
      expect(store.getState().reports).toHaveLength(2);

      // Selected report still f1
      expect(store.getState().selectedReportId).toBe("f1");

      // Reset
      store.getState().reset();
      expect(store.getState().reports).toHaveLength(0);
      expect(store.getState().selectedReportId).toBeNull();
      expect(store.getState().filter).toBe("all");
    });
  });
});