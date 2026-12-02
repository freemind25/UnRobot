import { describe, it, expect } from "vitest";
import type { AdvancedFingerprint } from "../v4Fingerprint";
import { computeAdvancedFingerprint, compareFingerprints, fingerprintStability } from "../v4Fingerprint";

function makeFingerprint(scale = 1): AdvancedFingerprint {
  return {
    basic: {
      avgSentenceLength: 12 * scale,
      vocabularyDensity: 0.5 * scale,
      connectorRate: 0.1 * scale,
      repetitionRate: 0.1 * scale,
      complexity: 0.5 * scale,
      personalMarkers: 0.1 * scale,
    },
    syntax: {
      subjectFirstRate: 0.5 * scale,
      adverbFirstRate: 0.1 * scale,
      prepositionalStartRate: 0.1 * scale,
      subordinateRate: 0.1 * scale,
      interrogativeRate: 0.05 * scale,
      imperativeRate: 0.05 * scale,
    },
    rhythm: {
      sentenceLengthCV: 0.2 * scale,
      punctuationPer100Words: 8 * scale,
      avgClauseCount: 1 * scale,
      shortSentenceRate: 0.2 * scale,
      longSentenceRate: 0.1 * scale,
    },
    lexical: {
      hapaxLegomenaRate: 0.3 * scale,
      functionalWordRate: 0.4 * scale,
      abstractWordRate: 0.1 * scale,
      avgWordLength: 5 * scale,
      typeTokenRatio: 0.4 * scale,
    },
    stylistic: {
      firstPersonRate: 0.05 * scale,
      passiveRate: 0.1 * scale,
      nominalizationRate: 0.05 * scale,
      hedgingRate: 0.05 * scale,
      exclamationRate: 0.02 * scale,
    },
  };
}

describe("v4Fingerprint", () => {
  it("fingerprints a text with varied sentence structures", () => {
    const text =
      "Vraiment ce sujet est complexe. Le rapport est rédigé par l'équipe qui travaille tard. " +
      "Pourquoi ce silence ? Cependant tout le monde semble satisfait. " +
      "Une phrase nominale. Est-ce vraiment utile ? Nous pensons que oui.";

    const fp = computeAdvancedFingerprint(text);

    expect(fp.syntax.adverbFirstRate).toBeGreaterThan(0);
    expect(fp.syntax.interrogativeRate).toBeGreaterThan(0);
    expect(fp.stylistic.passiveRate).toBeGreaterThan(0);
  });

  it("classifies verdicts consistently with the similarity score", () => {
    const base = makeFingerprint(1);
    const comparisons = [1, 20, 45, 75, 130].map(scale =>
      compareFingerprints(base, makeFingerprint(scale)),
    );

    const verdictFor = (similarity: number): string =>
      similarity > 85 ? "same_author"
        : similarity > 70 ? "likely_same"
          : similarity > 50 ? "uncertain"
            : similarity > 35 ? "likely_different"
              : "different_author";

    // The sweep must exercise every verdict band.
    expect(new Set(comparisons.map(c => c.verdict)).size).toBe(5);
    for (const comparison of comparisons) {
      expect(comparison.verdict).toBe(verdictFor(comparison.similarity));
    }
    // A growing distance can only lower the similarity.
    const similarities = comparisons.map(c => c.similarity);
    expect([...similarities].sort((a, b) => b - a)).toEqual(similarities);
  });

  it("computes a similarity between 0 and 100 sorted by delta", () => {
    const comparison = compareFingerprints(makeFingerprint(1), makeFingerprint(1.4));

    expect(comparison.similarity).toBeGreaterThanOrEqual(0);
    expect(comparison.similarity).toBeLessThanOrEqual(100);
    for (let i = 1; i < comparison.differences.length; i++) {
      expect(Math.abs(comparison.differences[i - 1].delta))
        .toBeGreaterThanOrEqual(Math.abs(comparison.differences[i].delta));
    }
    expect(["low", "medium", "high"]).toContain(comparison.differences[0].significance);
  });

  it("increases stability with the word count", () => {
    const fp = makeFingerprint(1);
    const stability = [5, 20, 100, 300, 1000].map(n => fingerprintStability(fp, n));

    expect(stability[0]).toBe(0);
    expect(stability[1]).toBeGreaterThan(0);
    expect(stability[1]).toBeLessThan(20);
    expect(stability[2]).toBeGreaterThan(20);
    expect(stability[2]).toBeLessThan(60);
    expect(stability[3]).toBeGreaterThan(60);
    for (const value of stability) expect(value).toBeLessThanOrEqual(100);
    expect([...stability].sort((a, b) => a - b)).toEqual(stability);
  });

  it("adds every stability bonus for distinctive fingerprints", () => {
    const distinctive: AdvancedFingerprint = {
      ...makeFingerprint(1),
      rhythm: { ...makeFingerprint(1).rhythm, avgClauseCount: 1.2, sentenceLengthCV: 0.4 },
      lexical: { ...makeFingerprint(1).lexical, typeTokenRatio: 0.7, hapaxLegomenaRate: 0.6 },
      stylistic: { ...makeFingerprint(1).stylistic, firstPersonRate: 0.2 },
      syntax: { ...makeFingerprint(1).syntax, subordinateRate: 0.3 },
    };

    expect(fingerprintStability(distinctive, 1200)).toBeGreaterThan(90);
    expect(fingerprintStability(distinctive, 1200)).toBeLessThanOrEqual(100);
  });
});
