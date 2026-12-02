import { describe, it, expect } from "vitest";
import type { StyleFingerprint } from "../multiAuthor";
import { detectMultiAuthor, fingerprintDistance } from "../multiAuthor";

const FINGERPRINT: StyleFingerprint = {
  avgSentenceLength: 12,
  vocabularyDensity: 0.5,
  connectorRate: 0.1,
  firstPersonRate: 0.05,
  avgWordLength: 5,
  sentenceLengthStdDev: 3,
  punctuationRate: 0.2,
  exclamationRate: 0.01,
};

const LONG_PARAGRAPH =
  "Le projet avance lentement mais surement. Les equipes travaillent sur les derniers details " +
  "et corrigent les anomalies signalees la semaine derniere. Nous esperons une livraison prochaine.";

const OTHER_PARAGRAPH =
  "Bonjour ! J'adore ce sujet, vraiment. Franchement, c'est passionnant et je veux en parler " +
  "tout de suite, avec enthousiasme et sans détour. Super, non ?";

describe("multiAuthor", () => {
  it("rejects empty text", () => {
    const result = detectMultiAuthor("   ");

    expect(result).toMatchObject({
      multiAuthorScore: 0,
      segmentCount: 0,
      segments: [],
      estimatedAuthors: 1,
      clusters: [],
    });
    expect(result.keyFeatures[0]).toContain("trop court");
  });

  it("rejects text shorter than 30 words", () => {
    expect(detectMultiAuthor("Une phrase courte. Puis une autre.").multiAuthorScore).toBe(0);
  });

  it("splits unbroken prose into sentence groups", () => {
    const text = Array(8).fill(LONG_PARAGRAPH).join(" ");
    const result = detectMultiAuthor(text);

    expect(result.segmentCount).toBeGreaterThanOrEqual(2);
    expect(result.multiAuthorScore).toBeGreaterThanOrEqual(0);
    expect(result.keyFeatures.length).toBeGreaterThan(0);
  });

  it("analyses a multi-paragraph text", () => {
    const text = [LONG_PARAGRAPH, OTHER_PARAGRAPH, LONG_PARAGRAPH, OTHER_PARAGRAPH].join("\n\n");
    const result = detectMultiAuthor(text);

    expect(result.segmentCount).toBeGreaterThanOrEqual(2);
    expect(result.language).toBe("fr");
    expect(result.segments).toHaveLength(result.segmentCount);
    expect(result.multiAuthorScore).toBeGreaterThanOrEqual(0);
    expect(result.multiAuthorScore).toBeLessThanOrEqual(100);
    expect(result.estimatedAuthors).toBeGreaterThanOrEqual(1);
    expect(result.clusters.length).toBeGreaterThan(0);
    for (const segment of result.segments) {
      expect(segment.end).toBeGreaterThan(segment.start);
      expect(segment.fingerprint.avgSentenceLength).toBeGreaterThanOrEqual(0);
    }
    expect(result.clusters[0].segmentCount).toBeGreaterThan(0);
  });

  it("detects English text", () => {
    const text = Array(4).fill(
      "The project moves forward slowly. The teams work on the final details and fix the issues.",
    ).join("\n\n");

    expect(detectMultiAuthor(text).language).toBe("en");
  });

  it("measures fingerprint distance", () => {
    expect(fingerprintDistance(FINGERPRINT, FINGERPRINT)).toBe(0);

    const different = { ...FINGERPRINT, avgSentenceLength: 30, vocabularyDensity: 0.9 };
    const distance = fingerprintDistance(FINGERPRINT, different);

    expect(distance).toBeGreaterThan(0);
    expect(distance).toBeLessThanOrEqual(100);
  });
});
