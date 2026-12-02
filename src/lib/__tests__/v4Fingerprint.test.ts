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

  it("classifies verdict bands across growing distances", () => {
    const base = makeFingerprint(1);
    const verdicts = new Set<string>();

    for (const scale of [1, 20, 45, 75, 130]) {
      verdicts.add(compareFingerprints(base, makeFingerprint(scale)).verdict);
    }

    expect(verdicts).toEqual(
      new Set(["same_author", "likely_same", "uncertain", "likely_different", "different_author"]),
    );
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

  it("scores stability by word-count bands", () => {
    const fp = makeFingerprint(1);

    expect(fingerprintStability(fp, 5)).toBe(0);
    expect(fingerprintStability(fp, 20)).toBeCloseTo(8, 1);
    expect(fingerprintStability(fp, 100)).toBeCloseTo(33.3, 1);
    expect(fingerprintStability(fp, 300)).toBeGreaterThan(60);
    expect(fingerprintStability(fp, 1000)).toBeLessThanOrEqual(100);
  });

  it("adds every stability bonus for distinctive fingerprints", () => {
    const distinctive: AdvancedFingerprint = {
      ...makeFingerprint(1),
      rhythm: { ...makeFingerprint(1).rhythm, avgClauseCount: 1.2, sentenceLengthCV: 0.4 },
      lexical: { ...makeFingerprint(1).lexical, typeTokenRatio: 0.7, hapaxLegomenaRate: 0.6 },
      stylistic: { ...makeFingerprint(1).stylistic, firstPersonRate: 0.2 },
      syntax: { ...makeFingerprint(1).syntax, subordinateRate: 0.3 },
    };

    expect(fingerprintStability(distinctive, 1200)).toBe(100);
  });
});
