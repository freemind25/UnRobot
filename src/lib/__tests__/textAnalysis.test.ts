import { describe, it, expect, afterEach } from "vitest";
import { analyzeText, computeModuleContributions } from "../textAnalysis";

const TEXT =
  "Le chat dort sur le canapé du salon. Il rêve de poissons et de voyages lointains. " +
  "Pourtant, la nuit tombe vite en hiver. Les lampes s'allument une à une dans la rue. " +
  "Un passant presse le pas, le col relevé. Cependant, personne ne semble pressé de rentrer.";

const FLAGS_KEY = "unrobot-feature-flags";

afterEach(() => localStorage.clear());

describe("textAnalysis", () => {
  it("decomposes the composite score into module contributions", () => {
    const result = analyzeText(TEXT);

    const contributions = computeModuleContributions(result);

    const expectedScores: Record<string, number> = {
      burstiness: result.burstinessScore,
      transition: result.transitionScore,
      perfection: result.perfectionScore,
      voice: result.voiceScore,
      perplexity: result.perplexityScore,
      vocabulary: result.vocabularyScore,
      depth: result.depthScore,
      structure: result.structureScore,
      semanticRepetition: result.semanticRepetitionScore,
      personalization: result.personalizationScore,
      paraphrase: result.paraphraseScore,
      style: result.styleScore,
      questionAvoidance: result.questionAvoidanceScore,
      orthographicPerfection: result.orthographicPerfectionScore,
    };

    expect(contributions).toHaveLength(14);
    expect(contributions.map(c => c.id)).toEqual(Object.keys(expectedScores));
    for (const contribution of contributions) {
      expect(contribution.score).toBe(Math.round(expectedScores[contribution.id]));
      expect(contribution.contribution).toBeCloseTo(
        Math.round(contribution.score * contribution.weight * 10) / 10,
        5,
      );
    }
    expect(contributions[0].label).toBe("Burstiness");
  });

  it("keeps the composite score within bounds", () => {
    const { score, humanizationScore } = analyzeText(TEXT);

    expect(Number.isInteger(score)).toBe(true);
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(100);
    expect(humanizationScore).toBeGreaterThanOrEqual(0);
    expect(humanizationScore).toBeLessThanOrEqual(100);
  });

  it("uses reciprocal rank fusion when the flag is enabled", () => {
    localStorage.setItem(FLAGS_KEY, JSON.stringify([{ id: "rrf-fusion", enabled: true }]));
    const rrf = analyzeText(TEXT);

    localStorage.setItem(FLAGS_KEY, JSON.stringify([{ id: "rrf-fusion", enabled: false }]));
    const weighted = analyzeText(TEXT);

    expect(rrf.score).toBeGreaterThanOrEqual(0);
    expect(rrf.score).toBeLessThanOrEqual(100);
    expect(rrf.humanizationScore).toBe(100 - rrf.score);
    expect(weighted.score).toBeGreaterThanOrEqual(0);
    expect(weighted.score).toBeLessThanOrEqual(100);
    // The flag must select a different fusion of the same module scores.
    expect(rrf.score).not.toBe(weighted.score);
  });

  it("ignores corrupted feature flags", () => {
    localStorage.setItem(FLAGS_KEY, JSON.stringify([{ id: "rrf-fusion", enabled: false }]));
    const expected = analyzeText(TEXT).score;

    localStorage.setItem(FLAGS_KEY, "{bad");
    const actual = analyzeText(TEXT).score;

    expect(actual).toBe(expected);
    expect(actual).toBeGreaterThanOrEqual(0);
    expect(actual).toBeLessThanOrEqual(100);
  });
});
