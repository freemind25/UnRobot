import { describe, it, expect } from "vitest";
import type { FingerprintValues } from "../signatureDrift";
import { analyzeSignatureDrift } from "../signatureDrift";

const BASE: FingerprintValues = {
  sentenceLength: 20,
  vocabularyDensity: 0.55,
  connectorRate: 0.03,
  repetitionRate: 0.08,
  complexity: 5,
  personalMarkers: 0.5,
};

describe("analyzeSignatureDrift", () => {
  it("reports no drift for identical fingerprints", () => {
    const result = analyzeSignatureDrift(BASE, BASE);

    expect(result.hasDrift).toBe(false);
    expect(result.overallDriftScore).toBe(0);
    expect(result.summary).toContain("reste stable");
  });

  it("ignores changes below the 5% threshold", () => {
    const result = analyzeSignatureDrift({ ...BASE, sentenceLength: 20.5 }, BASE);

    expect(result.hasDrift).toBe(false);
  });

  it("classifies low, medium and high magnitudes", () => {
    const low = analyzeSignatureDrift({ ...BASE, sentenceLength: 21 }, BASE);
    expect(low.explanations[0].magnitude).toBe("low");

    const medium = analyzeSignatureDrift({ ...BASE, sentenceLength: 25 }, BASE);
    expect(medium.explanations[0].magnitude).toBe("medium");

    const high = analyzeSignatureDrift({ ...BASE, sentenceLength: 40 }, BASE);
    expect(high.explanations[0].magnitude).toBe("high");
  });

  it("detects upward and downward directions", () => {
    const up = analyzeSignatureDrift({ ...BASE, vocabularyDensity: 0.7 }, BASE);
    expect(up.explanations[0]).toMatchObject({ direction: "up", dimension: "vocabularyDensity" });
    expect(up.explanations[0].explanation).toContain("diversifié");

    const down = analyzeSignatureDrift({ ...BASE, repetitionRate: 0.03 }, BASE);
    expect(down.explanations[0]).toMatchObject({ direction: "down", dimension: "repetitionRate" });
    expect(down.explanations[0].explanation).toContain("diminué");
  });

  it("handles a zero reference baseline", () => {
    const zero = analyzeSignatureDrift({ ...BASE, personalMarkers: 1 }, { ...BASE, personalMarkers: 0 });
    expect(zero.explanations[0].changePercent).toBe(100);

    const bothZero = analyzeSignatureDrift({ ...BASE, personalMarkers: 0 }, { ...BASE, personalMarkers: 0 });
    expect(bothZero.explanations.some((e) => e.dimension === "personalMarkers")).toBe(false);
  });

  it("sorts explanations by magnitude and caps the drift score", () => {
    const drifted = analyzeSignatureDrift(
      { sentenceLength: 40, vocabularyDensity: 1, connectorRate: 0.2, repetitionRate: 0.01, complexity: 9, personalMarkers: 2 },
      BASE,
    );

    expect(drifted.explanations.length).toBeGreaterThan(1);
    expect(drifted.explanations[0].magnitude).toBe("high");
    expect(drifted.overallDriftScore).toBeLessThanOrEqual(100);
  });

  it("uses singular and plural summaries", () => {
    const single = analyzeSignatureDrift({ ...BASE, sentenceLength: 40 }, BASE);
    expect(single.summary).toContain("sur 1 dimension.");

    const two = analyzeSignatureDrift({ ...BASE, sentenceLength: 40, complexity: 9 }, BASE);
    expect(two.summary).toContain("sur 2 dimensions.");

    const many = analyzeSignatureDrift(
      { ...BASE, sentenceLength: 40, complexity: 9, vocabularyDensity: 0.9 },
      BASE,
    );
    expect(many.summary).toContain("sur 3 dimensions.");
  });

  it("formats each dimension with its own precision and unit", () => {
    const result = analyzeSignatureDrift(
      { ...BASE, vocabularyDensity: 0.9, connectorRate: 0.09, complexity: 8 },
      BASE,
    );
    const density = result.explanations.find((e) => e.dimension === "vocabularyDensity")!;
    const connector = result.explanations.find((e) => e.dimension === "connectorRate")!;
    const complexity = result.explanations.find((e) => e.dimension === "complexity")!;

    expect(density.explanation).toContain("0.90");
    expect(connector.explanation).toContain("0.090");
    expect(complexity.explanation).toContain("8.0");
    expect(complexity.explanation).toContain("caractères");
  });
});
