import { describe, it, expect } from "vitest";
import type { HumanizeModeV2 } from "../humanizationV2";
import { getInterpolatedWeights, getModeProfile, MODE_WEIGHT_PROFILES } from "../knowledge/modeWeights";

const MODES = Object.keys(MODE_WEIGHT_PROFILES) as HumanizeModeV2[];
const sum = (weights: Record<string, number>) =>
  Object.values(weights).reduce((total, w) => total + w, 0);

describe("modeWeights", () => {
  it("defines a normalised profile for every mode", () => {
    expect(MODES.length).toBe(7);

    for (const mode of MODES) {
      const profile = getModeProfile(mode);
      expect(profile.id).toBe(mode);
      expect(profile.description.length).toBeGreaterThan(0);
      expect(sum(profile.weights)).toBeCloseTo(1, 3);
    }
  });

  it("returns the default weights at intensity 0 regardless of mode", () => {
    const natural = getInterpolatedWeights("natural" as HumanizeModeV2, 0);
    const technical = getInterpolatedWeights("technical" as HumanizeModeV2, 0);

    expect(natural).toEqual(technical);
    expect(sum(natural)).toBeCloseTo(1, 3);
  });

  it("returns the full mode profile at intensity 100", () => {
    for (const mode of MODES) {
      expect(getInterpolatedWeights(mode, 100)).toEqual(getModeProfile(mode).weights);
    }
  });

  it("clamps intensity below 0 and above 100", () => {
    expect(getInterpolatedWeights("academic" as HumanizeModeV2, -50))
      .toEqual(getInterpolatedWeights("academic" as HumanizeModeV2, 0));
    expect(getInterpolatedWeights("academic" as HumanizeModeV2, 200))
      .toEqual(getInterpolatedWeights("academic" as HumanizeModeV2, 100));
  });

  it("interpolates linearly between defaults and the mode profile", () => {
    const mode = "natural" as HumanizeModeV2;
    const at0 = getInterpolatedWeights(mode, 0);
    const at50 = getInterpolatedWeights(mode, 50);
    const at100 = getInterpolatedWeights(mode, 100);

    expect(at50.burstiness).toBeGreaterThan(at0.burstiness);
    expect(at50.burstiness).toBeLessThan(at100.burstiness);
    // Intermediate rounding can land within the module's 0.002 tolerance.
    expect(sum(at50)).toBeCloseTo(1, 2);
  });

  it("normalises every mode at an intermediate intensity", () => {
    for (const mode of MODES) {
      const weights = getInterpolatedWeights(mode, 33);
      expect(Object.keys(weights)).toEqual(Object.keys(getModeProfile(mode).weights));
      expect(sum(weights)).toBeCloseTo(1, 2);
    }
  });
});
