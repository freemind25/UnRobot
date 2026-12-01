import { describe, it, expect } from "vitest";
import {
  PER_LANG_ML_CALIBRATION,
  getMLThreshold,
  type PerLangMLCalibration,
} from "../perLanguageThresholds";

describe("PER_LANG_ML_CALIBRATION", () => {
  const entries = Object.entries(PER_LANG_ML_CALIBRATION) as Array<
    [string, PerLangMLCalibration]
  >;

  it("décrit les trois langues supportées", () => {
    expect(Object.keys(PER_LANG_ML_CALIBRATION).sort()).toEqual(["ar", "en", "fr"]);
  });

  it.each(entries)("cohérence interne des métriques de %s", (lang, cal) => {
    expect(cal.language).toBe(lang);
    // Le seuil est exprimé deux fois : probabilité et score 0-100
    expect(cal.threshold).toBeGreaterThan(0);
    expect(cal.threshold).toBeLessThan(1);
    expect(cal.thresholdPercent).toBe(Math.round(cal.threshold * 100));
    // Le corpus se partitionne exactement en IA + humain
    expect(cal.ai + cal.human).toBe(cal.n);
    expect(cal.ai).toBeGreaterThan(0);
    expect(cal.human).toBeGreaterThan(0);
    for (const metric of [cal.f1, cal.precision, cal.recall, cal.accuracy]) {
      expect(metric).toBeGreaterThan(0);
      expect(metric).toBeLessThanOrEqual(1);
    }
    expect(cal.meanProbAI).toBeGreaterThan(cal.meanProbHuman);
    expect(cal.cohensD).toBeGreaterThan(0);
  });
});

describe("getMLThreshold", () => {
  it.each([
    ["fr", 0.3],
    ["en", 0.5],
    ["ar", 0.45],
  ])("renvoie le seuil calibré pour %s", (lang, expected) => {
    expect(getMLThreshold(lang)).toBe(expected);
  });

  it("retombe sur 50 % pour une langue inconnue", () => {
    expect(getMLThreshold("ja")).toBe(0.5);
    expect(getMLThreshold("")).toBe(0.5);
  });
});
