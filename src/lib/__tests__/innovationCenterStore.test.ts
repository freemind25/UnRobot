import { describe, it, expect, beforeEach, vi } from "vitest";
import type { ResearchNote, Experiment, BenchmarkRun } from "../innovationCenter";
import {
  getResearchNotes, saveResearchNote, deleteResearchNote,
  getFeatureFlags, toggleFeatureFlag, isFeatureEnabled,
  getInnovationRoadmap,
  getBenchmarkRuns, saveBenchmarkRun,
  getExperiments, saveExperiment, deleteExperiment,
  getResearchSession, addResearchAnalysis, removeResearchAnalysis, setComparison, clearResearchSession,
} from "../innovationCenterStore";

function makeNote(overrides: Partial<ResearchNote> = {}): ResearchNote {
  return {
    id: "n1",
    title: "t",
    content: "c",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    tags: [],
    status: "draft",
    ...overrides,
  };
}

function makeBenchmark(id: string): BenchmarkRun {
  return {
    id,
    timestamp: "2026-01-01T00:00:00.000Z",
    version: "1.0.0",
    results: [],
    summary: { humanAvgScore: 0, aiAvgScore: 0, separation: 0, totalTests: 0, passed: 0, failed: 0 },
  };
}

function makeExperiment(overrides: Partial<Experiment> = {}): Experiment {
  return {
    id: "e1",
    name: "exp",
    hypothesis: "h",
    featureFlags: [],
    startDate: "2026-01-01",
    status: "planned",
    metrics: [],
    ...overrides,
  };
}

describe("innovationCenterStore", () => {
  beforeEach(() => {
    localStorage.clear();
    clearResearchSession();
  });

  it("creates, updates and deletes a research note", () => {
    expect(getResearchNotes()).toEqual([]);

    saveResearchNote(makeNote());
    expect(getResearchNotes()).toHaveLength(1);

    saveResearchNote(makeNote({ title: "t2" }));
    const notes = getResearchNotes();
    expect(notes).toHaveLength(1);
    expect(notes[0].title).toBe("t2");

    saveResearchNote(makeNote({ id: "n2", title: "second" }));
    expect(getResearchNotes().map(n => n.id)).toEqual(["n2", "n1"]);

    deleteResearchNote("n1");
    expect(getResearchNotes().map(n => n.id)).toEqual(["n2"]);
  });

  it("returns four default feature flags", () => {
    const flags = getFeatureFlags();
    expect(flags.map(f => f.id)).toEqual([
      "forensics-v2",
      "humanization-modes",
      "knowledge-packs",
      "rrf-fusion",
    ]);
  });

  it("toggles a feature flag and persists it", () => {
    const before = isFeatureEnabled("knowledge-packs");
    expect(before).toBe(false);

    const toggled = toggleFeatureFlag("knowledge-packs");
    expect(toggled.find(f => f.id === "knowledge-packs")?.enabled).toBe(true);
    expect(toggled.find(f => f.id === "knowledge-packs")?.lastToggledAt).toBeDefined();
    expect(isFeatureEnabled("knowledge-packs")).toBe(true);
    expect(getFeatureFlags().find(f => f.id === "knowledge-packs")?.enabled).toBe(true);
  });

  it("ignores an unknown flag id", () => {
    const before = getFeatureFlags();
    const after = toggleFeatureFlag("does-not-exist");
    expect(after).toEqual(before);
    expect(isFeatureEnabled("does-not-exist")).toBe(false);
  });

  it("exposes the innovation roadmap", () => {
    const items = getInnovationRoadmap();
    expect(items).toHaveLength(5);
    expect(new Set(items.map(i => i.id)).size).toBe(5);
  });

  it("keeps only the 50 most recent benchmark runs", () => {
    expect(getBenchmarkRuns()).toEqual([]);
    for (let i = 0; i < 52; i++) saveBenchmarkRun(makeBenchmark(`b${i}`));

    const runs = getBenchmarkRuns();
    expect(runs).toHaveLength(50);
    expect(runs[0].id).toBe("b51");
    expect(runs[49].id).toBe("b2");
  });

  it("creates, updates and deletes an experiment", () => {
    expect(getExperiments()).toEqual([]);

    saveExperiment(makeExperiment());
    expect(getExperiments()).toHaveLength(1);

    saveExperiment(makeExperiment({ name: "exp2" }));
    expect(getExperiments()).toHaveLength(1);
    expect(getExperiments()[0].name).toBe("exp2");

    deleteExperiment("e1");
    expect(getExperiments()).toEqual([]);
  });

  it("runs the research session lifecycle", () => {
    const session = getResearchSession();
    expect(session.analyses).toEqual([]);
    expect(session.comparisonIds).toBeNull();

    const result = addResearchAnalysis("label", "Un texte suffisamment long pour être analysé par le système d'analyse. ".repeat(2));
    expect(typeof result.score).toBe("number");

    const added = getResearchSession().analyses;
    expect(added).toHaveLength(1);
    expect(added[0].label).toBe("label");
    expect(added[0].id).toMatch(/^research-\d+$/);

    setComparison([added[0].id]);
    expect(getResearchSession().comparisonIds).toEqual([added[0].id]);

    removeResearchAnalysis(added[0].id);
    expect(getResearchSession().analyses).toEqual([]);
    expect(getResearchSession().comparisonIds).toBeNull();
  });

  it("keeps the comparison when the removed analysis is not part of it", () => {
    addResearchAnalysis("a", "Premier texte assez long pour être analysé correctement. ".repeat(2));
    addResearchAnalysis("b", "Deuxième texte assez long pour être analysé correctement. ".repeat(2));

    const [first, second] = getResearchSession().analyses;
    setComparison([second.id]);
    removeResearchAnalysis(first.id);

    expect(getResearchSession().analyses).toHaveLength(1);
    expect(getResearchSession().comparisonIds).toEqual([second.id]);
  });

  it("clears the research session", () => {
    addResearchAnalysis("l", "Un texte suffisamment long pour être analysé. ".repeat(2));
    clearResearchSession();
    expect(getResearchSession()).toEqual({ analyses: [], comparisonIds: null });
  });

  it("falls back to defaults when stored JSON is corrupted", () => {
    localStorage.setItem("unrobot-research-notes", "{bad");
    localStorage.setItem("unrobot-feature-flags", "{bad");
    localStorage.setItem("unrobot-benchmark-runs", "{bad");
    localStorage.setItem("unrobot-experiments", "{bad");

    expect(getResearchNotes()).toEqual([]);
    expect(getFeatureFlags()).toHaveLength(4);
    expect(getBenchmarkRuns()).toEqual([]);
    expect(getExperiments()).toEqual([]);
  });

  it("falls back to an empty research session on corrupted storage", async () => {
    vi.resetModules();
    localStorage.setItem("unrobot-research-session", "{bad");
    const fresh = await import("../innovationCenterStore");
    expect(fresh.getResearchSession()).toEqual({ analyses: [], comparisonIds: null });
  });
});
