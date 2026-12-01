import { describe, it, expect, beforeEach } from "vitest";
import {
  getResearchNotes, saveResearchNote, deleteResearchNote,
  getFeatureFlags, toggleFeatureFlag, isFeatureEnabled,
  getInnovationRoadmap,
  getBenchmarkRuns, saveBenchmarkRun,
  getExperiments, saveExperiment, deleteExperiment,
  getResearchSession, addResearchAnalysis, removeResearchAnalysis, setComparison, clearResearchSession,
} from "../innovationCenterStore";

describe("innovationCenterStore", () => {
  beforeEach(() => localStorage.clear());

  it("research notes CRUD", () => {
    expect(getResearchNotes()).toEqual([]);
    const note: any = { id: "n1", title: "t", content: "c", createdAt: new Date().toISOString() };
    saveResearchNote(note);
    expect(getResearchNotes()).toHaveLength(1);
    // update existing
    saveResearchNote({ ...note, title: "t2" });
    expect(getResearchNotes()[0].title).toBe("t2");
    deleteResearchNote("n1");
    expect(getResearchNotes()).toEqual([]);
  });

  it("feature flags default + toggle + isFeatureEnabled", () => {
    const flags = getFeatureFlags();
    expect(flags.length).toBeGreaterThan(0);
    const id = flags[0].id;
    const before = isFeatureEnabled(id);
    toggleFeatureFlag(id);
    expect(isFeatureEnabled(id)).toBe(!before);
    // toggle unknown id does not throw
    const res = toggleFeatureFlag("nope");
    expect(Array.isArray(res)).toBe(true);
  });

  it("innovation roadmap returns items", () => {
    const items = getInnovationRoadmap();
    expect(items.length).toBeGreaterThan(0);
    expect(items[0]).toHaveProperty("id");
  });

  it("benchmark runs save with cap 50", () => {
    expect(getBenchmarkRuns()).toEqual([]);
    for (let i = 0; i < 52; i++) saveBenchmarkRun({ id: `b${i}` } as any);
    const runs = getBenchmarkRuns();
    expect(runs.length).toBe(50);
  });

  it("experiments CRUD", () => {
    expect(getExperiments()).toEqual([]);
    const exp: any = { id: "e1", name: "exp" };
    saveExperiment(exp);
    expect(getExperiments()).toHaveLength(1);
    saveExperiment({ ...exp, name: "exp2" });
    expect(getExperiments()[0].name).toBe("exp2");
    deleteExperiment("e1");
    expect(getExperiments()).toEqual([]);
  });

  it("research session lifecycle", () => {
    const s = getResearchSession();
    expect(s.analyses).toEqual([]);
    expect(s.comparisonIds).toBeNull();
    const r = addResearchAnalysis("label", "Un texte suffisamment long pour être analysé par le système d'analyse. ".repeat(2));
    expect(r).toBeDefined();
    const s2 = getResearchSession();
    expect(s2.analyses).toHaveLength(1);
    setComparison(["research-1"]);
    expect(getResearchSession().comparisonIds).toEqual(["research-1"]);
    removeResearchAnalysis("research-1");
    expect(getResearchSession().analyses).toHaveLength(0);
    expect(getResearchSession().comparisonIds).toBeNull();
  });

  it("clearResearchSession resets", () => {
    addResearchAnalysis("l", "Un texte suffisamment long pour être analysé. ".repeat(2));
    clearResearchSession();
    expect(getResearchSession().analyses).toEqual([]);
  });

  it("loadJSON catch on corrupted storage", () => {
    localStorage.setItem("unrobot-research-notes", "{bad");
    expect(getResearchNotes()).toEqual([]);
    localStorage.setItem("unrobot-feature-flags", "{bad");
    // getFeatureFlags falls back to DEFAULT_FLAGS
    expect(getFeatureFlags().length).toBeGreaterThan(0);
    localStorage.setItem("unrobot-benchmark-runs", "{bad");
    expect(getBenchmarkRuns()).toEqual([]);
    localStorage.setItem("unrobot-experiments", "{bad");
    expect(getExperiments()).toEqual([]);
  });
});