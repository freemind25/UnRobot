/**
 * Observatory Phase 6 — Regression Report Store (Zustand)
 *
 * Reactive state management for the Automatic Regression Report viewer.
 * Stores generated reports, allows selection, and provides computed
 * aggregates (pass/warning/fail counts, latest report).
 */

import { create } from "zustand";
import type { AutoRegressionReport } from "./autoRegressionReport";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type ReportFilter = "all" | "pass" | "warning" | "fail";

export interface RegressionReportState {
  /** All generated reports (newest first) */
  reports: AutoRegressionReport[];
  /** Currently selected report ID for detail view */
  selectedReportId: string | null;
  /** Active filter */
  filter: ReportFilter;
  /** Whether any report has been generated */
  hasData: boolean;
  /** Last error */
  error: string | null;
}

export interface RegressionReportActions {
  /** Add a new report (prepends — newest first) */
  addReport: (report: AutoRegressionReport) => void;
  /** Replace all reports (e.g. loaded from storage) */
  setReports: (reports: AutoRegressionReport[]) => void;
  /** Select a report by ID to view details */
  selectReport: (id: string | null) => void;
  /** Set the active filter */
  setFilter: (filter: ReportFilter) => void;
  /** Remove a report by ID */
  removeReport: (id: string) => void;
  /** Clear all state */
  reset: () => void;
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export const useRegressionReportStore = create<
  RegressionReportState & RegressionReportActions
>((set, get) => ({
  // --- State ---
  reports: [],
  selectedReportId: null,
  filter: "all",
  hasData: false,
  error: null,

  // --- Actions ---

  addReport: (report: AutoRegressionReport) => {
    set({
      reports: [report, ...get().reports],
      hasData: true,
      error: null,
    });
  },

  setReports: (reports: AutoRegressionReport[]) => {
    set({
      reports,
      hasData: reports.length > 0,
      error: null,
    });
  },

  selectReport: (id: string | null) => {
    set({ selectedReportId: id });
  },

  setFilter: (filter: ReportFilter) => {
    set({ filter });
  },

  removeReport: (id: string) => {
    const { reports, selectedReportId } = get();
    const filtered = reports.filter((r) => r.id !== id);
    set({
      reports: filtered,
      hasData: filtered.length > 0,
      selectedReportId: selectedReportId === id ? null : selectedReportId,
    });
  },

  reset: () =>
    set({
      reports: [],
      selectedReportId: null,
      filter: "all",
      hasData: false,
      error: null,
    }),
}));