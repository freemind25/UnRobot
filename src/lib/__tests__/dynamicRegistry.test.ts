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

const lastEntry = () => {
  const entries = getOverlay().entries;
  return entries[entries.length - 1];
};

describe("dynamicRegistry", () => {
  beforeEach(() => {
    localStorage.clear();
    resetOverlay();
  });

  it("returns the static metrics when no overlay exists", () => {
    const metrics = getOverriddenMetrics() as Record<string, Record<string, number>>;
    expect(hasOverlay()).toBe(false);
    expect(metrics.burstiness.weight).toBe(0.13);
  });

  it("overrides a metric field", () => {
    setMetricField("burstiness", "weight", 0.5);

    expect(hasOverlay()).toBe(true);
    expect(getOverlayCount()).toBe(1);
    expect((getOverriddenMetrics() as Record<string, Record<string, number>>).burstiness.weight).toBe(0.5);
    expect(lastEntry()).toMatchObject({ op: "set", path: "metrics.burstiness.weight", value: 0.5 });
  });

  it("overrides nested metric parameters", () => {
    setMetricField("burstiness", "params.minWordsPerSentence", 7);

    const metrics = getOverriddenMetrics() as Record<string, { params?: Record<string, number> }>;
    expect(metrics.burstiness.params?.minWordsPerSentence).toBe(7);
  });

  it("ignores an override for an unknown metric", () => {
    setMetricField("inconnue", "weight", 0.5);
    expect(getOverriddenMetrics()).not.toHaveProperty("inconnue");
  });

  it("removes a metric", () => {
    removeMetric("burstiness");
    const metrics = getOverriddenMetrics() as Record<string, Record<string, number>>;
    expect(metrics.burstiness).toBeUndefined();
    expect(lastEntry()).toMatchObject({ op: "remove", path: "metrics.burstiness" });
  });

  it("records detail rule add, update and remove", () => {
    addDetailRule({ id: "r1" });
    expect(lastEntry().path).toMatch(/^detailRules\.\d+$/);
    expect(lastEntry().value).toEqual({ id: "r1" });

    updateDetailRule(0, { id: "r2" });
    expect(lastEntry()).toMatchObject({ op: "set", path: "detailRules.0", value: { id: "r2" } });

    removeDetailRule(0);
    expect(lastEntry()).toMatchObject({ op: "remove", path: "detailRules.0" });
    expect(getOverlayCount()).toBe(3);
  });

  it("applies detail rule removals in range only", () => {
    removeDetailRule(0);
    removeDetailRule(999);
    addDetailRule({ id: "after-removal" });

    expect(getOverlay().entries.map(e => e.path)).toContain("detailRules.0");
  });

  it("applies checklist rule removals in range only", () => {
    removeChecklistRule(0);
    removeChecklistRule(999);
    addChecklistRule({ id: "after-removal" });

    expect(getOverlay().entries.map(e => e.path)).toContain("checklistRules.0");
  });

  it("records checklist rule add and remove", () => {
    addChecklistRule({ id: "c1" });
    expect(lastEntry().path).toMatch(/^checklistRules\.\d+$/);

    removeChecklistRule(0);
    expect(lastEntry()).toMatchObject({ op: "remove", path: "checklistRules.0" });
  });

  it("records pattern add and remove", () => {
    addPattern({ id: "p1" });
    expect(lastEntry().path).toBe("patterns.added.0");

    removeAddedPattern(0);
    expect(lastEntry()).toMatchObject({ op: "remove", path: "patterns.added.0" });
  });

  it("records AI phrase add and remove", () => {
    addAiPhrase({ phrase: "foo", weight: 1 });
    expect(lastEntry().path).toBe("phrases.added.0");

    removeAddedPhrase(0);
    expect(lastEntry()).toMatchObject({ op: "remove", path: "phrases.added.0" });
  });

  it("records connector add and remove", () => {
    addConnector({ connector: "x", weight: 1 });
    expect(lastEntry().path).toBe("connectors.added.0");

    removeAddedConnector(0);
    expect(lastEntry()).toMatchObject({ op: "remove", path: "connectors.added.0" });
  });

  it("resets the overlay", () => {
    setMetricField("burstiness", "weight", 0.5);
    expect(hasOverlay()).toBe(true);

    resetOverlay();
    expect(hasOverlay()).toBe(false);
    expect(getOverlayCount()).toBe(0);
  });

  it("round-trips the overlay through export and import", () => {
    setMetricField("burstiness", "weight", 0.7);
    const json = exportOverlay();
    resetOverlay();

    expect(importOverlay(json)).toEqual({ success: true });
    expect(hasOverlay()).toBe(true);
    expect(lastEntry()).toMatchObject({ path: "metrics.burstiness.weight", value: 0.7 });
  });

  it("rejects invalid overlays", () => {
    expect(importOverlay("{bad")).toEqual({ success: false, error: "JSON invalide" });
    expect(importOverlay(JSON.stringify({ version: "1", entries: "nope" })))
      .toEqual({ success: false, error: "Format d'overlay invalide" });
    expect(importOverlay(JSON.stringify({ entries: [] }))).toMatchObject({ success: false });
    expect(hasOverlay()).toBe(false);
  });

  it("applies every section of a knowledge pack", () => {
    const applied = applyPackData({
      metrics: { burstiness: { weight: 0.9, thresholds: { a: 1 } } },
      detailRules: [{ id: "r" }],
      checklistRules: [{ id: "c" }],
      patterns: [{ id: "p" }],
      aiPhrases: [{ phrase: "hi", weight: 1 }],
      connectors: [{ connector: "and", weight: 1 }],
    });

    expect(applied).toBe(7);
    expect(getOverlayCount()).toBe(7);
    expect((getOverriddenMetrics() as Record<string, Record<string, number>>).burstiness.weight).toBe(0.9);
  });

  it("ignores non-numeric metric values in a pack", () => {
    const applied = applyPackData({
      metrics: { burstiness: { weight: "x", params: { a: "y" }, ignored: null } },
    });
    expect(applied).toBe(0);
    expect(hasOverlay()).toBe(false);
  });

  it("returns an empty overlay shape", () => {
    const overlay = getOverlay();
    expect(overlay).toHaveProperty("entries");
    expect(overlay.entries).toEqual([]);
  });
});
