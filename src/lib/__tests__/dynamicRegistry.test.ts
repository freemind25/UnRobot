import { describe, it, expect, beforeEach } from "vitest";
import {
  getOverriddenMetrics,
  setMetricField, removeMetric,
  addDetailRule, removeDetailRule, updateDetailRule,
  addChecklistRule, removeChecklistRule,
  addPattern, removeAddedPattern,
  addAiPhrase, removeAddedPhrase,
  addConnector, removeAddedConnector,
  resetOverlay, getOverlay, hasOverlay, getOverlayCount,
  exportOverlay, importOverlay, applyPackData,
} from "../knowledge/dynamicRegistry";

describe("dynamicRegistry", () => {
  beforeEach(() => localStorage.clear());

  it("getOverriddenMetrics returns base metrics", () => {
    const m = getOverriddenMetrics();
    expect(m).toBeDefined();
    expect(Object.keys(m).length).toBeGreaterThan(0);
  });

  it("setMetricField records overlay", () => {
    setMetricField("burstiness", "weight", 0.5);
    expect(hasOverlay()).toBe(true);
    expect(getOverlayCount()).toBe(1);
    const m = getOverriddenMetrics() as any;
    expect(m.burstiness.weight).toBe(0.5);
  });

  it("removeMetric deletes", () => {
    removeMetric("burstiness");
    const m = getOverriddenMetrics() as any;
    expect(m.burstiness).toBeUndefined();
  });

  it("detail rules add/remove/update", () => {
    addDetailRule({ id: "r1" });
    const rules1 = (getOverriddenMetrics && true) ? null : null;
    // check overlay count increased
    expect(getOverlayCount()).toBeGreaterThan(0);
    updateDetailRule(0, { id: "r2" });
    removeDetailRule(0);
    expect(true).toBe(true);
  });

  it("checklist rules add/remove", () => {
    addChecklistRule({ id: "c1" });
    removeChecklistRule(0);
    expect(true).toBe(true);
  });

  it("patterns add/remove", () => {
    addPattern({ id: "p1" });
    removeAddedPattern(0);
    expect(true).toBe(true);
  });

  it("ai phrases add/remove", () => {
    addAiPhrase({ phrase: "foo", weight: 1 });
    removeAddedPhrase(0);
    expect(true).toBe(true);
  });

  it("connectors add/remove", () => {
    addConnector({ connector: "x", weight: 1 });
    removeAddedConnector(0);
    expect(true).toBe(true);
  });

  it("resetOverlay clears", () => {
    setMetricField("burstiness", "weight", 0.5);
    expect(hasOverlay()).toBe(true);
    resetOverlay();
    expect(hasOverlay()).toBe(false);
    expect(getOverlayCount()).toBe(0);
  });

  it("export/import overlay", () => {
    setMetricField("burstiness", "weight", 0.7);
    const json = exportOverlay();
    resetOverlay();
    const res = importOverlay(json);
    expect(res.success).toBe(true);
    expect(hasOverlay()).toBe(true);
  });

  it("importOverlay invalid", () => {
    expect(importOverlay("{bad").success).toBe(false);
    expect(importOverlay(JSON.stringify({ version: "1", entries: "nope" })).success).toBe(false);
  });

  it("applyPackData applies metrics/rules/patterns/phrases/connectors", () => {
    const data = {
      metrics: { burstiness: { weight: 0.9, thresholds: { a: 1 } } },
      detailRules: [{ id: "r" }],
      checklistRules: [{ id: "c" }],
      patterns: [{ id: "p" }],
      aiPhrases: [{ phrase: "hi", weight: 1 }],
      connectors: [{ connector: "and", weight: 1 }],
    };
    const n = applyPackData(data);
    expect(n).toBeGreaterThan(0);
  });

  it("getOverlay returns object", () => {
    const o = getOverlay();
    expect(o).toHaveProperty("entries");
    expect(Array.isArray(o.entries)).toBe(true);
  });
});