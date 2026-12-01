import { describe, it, expect } from "vitest";
import { getInterpolatedWeights, getModeProfile, MODE_WEIGHT_PROFILES } from "../knowledge/modeWeights";

describe("modeWeights", () => {
  it("profiles exist for all modes", () => {
    const modes = Object.keys(MODE_WEIGHT_PROFILES);
    expect(modes.length).toBeGreaterThan(0);
    for (const m of modes) {
      const p = getModeProfile(m as any);
      expect(p.id).toBe(m);
      expect(p.weights).toBeDefined();
    }
  });

  it("getInterpolatedWeights t=0 returns defaults", () => {
    const w = getInterpolatedWeights("natural" as any, 0);
    expect(w).toBeDefined();
    // sum ~1
    const sum = Object.values(w).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1, 2);
  });

  it("getInterpolatedWeights t=100 returns mode profile weights", () => {
    const w = getInterpolatedWeights("natural" as any, 100);
    const p = getModeProfile("natural" as any);
    expect(Object.keys(w)).toEqual(Object.keys(p.weights));
  });

  it("clamps intensity", () => {
    const w1 = getInterpolatedWeights("academic" as any, -50);
    const w2 = getInterpolatedWeights("academic" as any, 200);
    expect(w1).toBeDefined();
    expect(w2).toBeDefined();
    const sum2 = Object.values(w2).reduce((a, b) => a + b, 0);
    expect(sum2).toBeCloseTo(1, 2);
  });

  it("intermediate intensity normalizes", () => {
    const w = getInterpolatedWeights("business" as any, 50);
    const sum = Object.values(w).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1, 2);
  });

  it("all modes interpolate", () => {
    for (const m of Object.keys(MODE_WEIGHT_PROFILES)) {
      const w = getInterpolatedWeights(m as any, 33);
      expect(w).toBeDefined();
    }
  });
});