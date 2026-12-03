import { describe, it, expect } from "vitest";
import { knowledge, resolveChecklistRule } from "../knowledge/registry";

describe("knowledge registry", () => {
  it("exposes a metric configuration and its weight", () => {
    const metric = knowledge.metric("burstiness");

    expect(metric.id).toBe("burstiness");
    expect(knowledge.weight("burstiness")).toBe(metric.weight);
  });

  it("applies a mode weight when the mode exists", () => {
    const metric = Object.values(knowledge.allMetrics()).find(
      (m) => m.modeWeights && Object.keys(m.modeWeights).length > 0,
    )!;
    const mode = Object.keys(metric.modeWeights!)[0];

    expect(knowledge.weight(metric.id, mode)).toBe(metric.modeWeights![mode]);
    expect(knowledge.weight(metric.id, "mode-inexistant")).toBe(metric.weight);
  });

  it("throws for an unknown metric", () => {
    expect(() => knowledge.metric("inconnue")).toThrow('Métrique inconnue : "inconnue"');
  });

  it("reads known thresholds and rejects unknown ones", () => {
    const metric = Object.values(knowledge.allMetrics()).find(
      (m) => m.thresholds && Object.keys(m.thresholds).length > 0,
    )!;
    const key = Object.keys(metric.thresholds!)[0];

    expect(knowledge.threshold(metric.id, key)).toBe(metric.thresholds![key]);
    expect(() => knowledge.threshold(metric.id, "seuil-inexistant")).toThrow("Seuil inconnu");
    expect(() => knowledge.threshold("sans-seuils", "x")).toThrow("Métrique inconnue");
  });

  it("reads known params and rejects unknown ones", () => {
    const metric = Object.values(knowledge.allMetrics()).find(
      (m) => m.params && Object.keys(m.params).length > 0,
    )!;
    const key = Object.keys(metric.params!)[0];

    expect(knowledge.param(metric.id, key)).toBe(metric.params![key]);
    expect(() => knowledge.param(metric.id, "param-inexistant")).toThrow("Paramètre inconnu");
  });

  it("defaults the multiplier to 0 when unset", () => {
    const without = Object.values(knowledge.allMetrics()).find((m) => m.multiplier === undefined);

    if (without) expect(knowledge.multiplier(without.id)).toBe(0);
  });

  it("only exposes weighted metrics in compositeWeights", () => {
    const weights = knowledge.compositeWeights();

    for (const [id, weight] of Object.entries(weights)) {
      expect(weight).toBeGreaterThan(0);
      expect(knowledge.metric(id).weight).toBe(weight);
    }
  });

  it("filters detail rules by metric", () => {
    const all = knowledge.allDetails();
    const metricId = all[0].metricId;
    const filtered = knowledge.details(metricId);

    expect(filtered.length).toBeGreaterThan(0);
    expect(filtered.every((r) => r.metricId === metricId)).toBe(true);
    expect(knowledge.details("aucune-regle")).toEqual([]);
  });

  it("reads humanization scores and rejects unknown ids", () => {
    const id = Object.keys(knowledge.humanization().scores)[0];

    expect(knowledge.humanScore(id)).toBeDefined();
    expect(() => knowledge.humanScore("inconnu")).toThrow("Sous-score humanization inconnu");
  });

  it("exposes global, forensics and pattern collections", () => {
    expect(knowledge.global()).toBeDefined();
    expect(knowledge.forensics().indicators).toBeDefined();
    expect(knowledge.aiPhrases().length).toBeGreaterThan(0);
    expect(knowledge.connectors().length).toBeGreaterThan(0);
    expect(knowledge.patterns().length).toBeGreaterThan(0);
    expect(knowledge.checklist().length).toBeGreaterThan(0);
    expect(Object.keys(knowledge.allModeProfiles()).length).toBeGreaterThan(0);
  });
});

describe("knowledge registry — résolution des champs optionnels", () => {
  it("minWords et minUniqueWords valent 0 sans configuration", () => {
    expect(knowledge.minWords("burstiness")).toBe(0);
    expect(knowledge.minUniqueWords("burstiness")).toBe(0);
  });

  it("minWords et minUniqueWords lisent la configuration quand elle existe", () => {
    expect(knowledge.minWords("compressionRatio")).toBeGreaterThan(0);
    expect(knowledge.minUniqueWords("zipf")).toBeGreaterThan(0);
  });

  it("resolveChecklistRule renseigne les champs absents", () => {
    expect(resolveChecklistRule({ label: "Sans drapeau", type: "pattern" })).toEqual({
      label: "Sans drapeau",
      type: "pattern",
      patternFlag: "",
    });
    expect(resolveChecklistRule({ label: "Sans seuil", type: "score" })).toEqual({
      label: "Sans seuil",
      type: "score",
      scoreMetric: "",
      comparison: "<",
      value: 0,
    });
  });

  it("resolveChecklistRule conserve les champs fournis", () => {
    expect(
      resolveChecklistRule({
        label: "Seuil haut",
        type: "score",
        scoreMetric: "sucks",
        comparison: ">",
        value: 70,
      }),
    ).toEqual({ label: "Seuil haut", type: "score", scoreMetric: "sucks", comparison: ">", value: 70 });
    expect(
      resolveChecklistRule({ label: "Flag", type: "pattern", patternFlag: "Langage vague" }),
    ).toEqual({ label: "Flag", type: "pattern", patternFlag: "Langage vague" });
  });

  it("resolvedChecklist expose une règle résolue par règle de checklist", () => {
    const resolved = knowledge.resolvedChecklist();
    expect(resolved).toHaveLength(knowledge.checklist().length);
    for (const rule of resolved) {
      if (rule.type === "pattern") expect(rule.patternFlag).not.toBe("");
      else expect(rule.value).toBeGreaterThan(0);
    }
  });
});
