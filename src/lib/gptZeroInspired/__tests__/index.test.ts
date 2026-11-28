/**
 * gptZeroInspired/__tests__/index.test.ts — Tests pour les 6 modules GPTZero.
 */

import { describe, it, expect } from "vitest";

import { computeConfidenceCategory, getConfidenceColor } from "../confidenceCategories";
import { smoothWithHMM, getSmoothedScores } from "../hmmSmoother";
import { weightByDistribution } from "../documentWeighting";
import { classifyESL, getESLAdjustment } from "../eslPreClassifier";
import { detectBypassAttempt } from "../paraphraseShield";
import { classifyDocument } from "../mixedClassifier";
import { enhanceAnalysis } from "../index";

// ── Confidence Categories ──────────────────────────────────────────

describe("confidenceCategories", () => {
  it("score 0 → very_likely_human", () => {
    const r = computeConfidenceCategory(0, "du texte en français");
    expect(r.category).toBe("very_likely_human");
    expect(r.estimatedErrorRate).toBeLessThan(0.01);
  });

  it("score 80 EN → very_likely_ai", () => {
    const r = computeConfidenceCategory(80, "the text is clearly in english");
    expect(r.category).toBe("very_likely_ai");
  });

  it("arabic text uses AR thresholds", () => {
    const r = computeConfidenceCategory(30, "هذا نص باللغة العربية");
    expect(r.category).toBe("likely_human");
  });

  it("getConfidenceColor returns correct Tailwind classes", () => {
    const c1 = getConfidenceColor("very_likely_human");
    expect(c1.text).toContain("emerald");
    expect(c1.progress).toBe("bg-emerald-500");

    const c2 = getConfidenceColor("very_likely_ai");
    expect(c2.text).toContain("red");
  });
});

// ── HMM Smoother ───────────────────────────────────────────────────

describe("hmmSmoother", () => {
  it("empty input returns empty", () => {
    expect(smoothWithHMM([])).toEqual([]);
  });

  it("single low score → H state", () => {
    const result = smoothWithHMM([10]);
    expect(result[0].state).toBe("H");
  });

  it("single high score → A state", () => {
    const result = smoothWithHMM([90]);
    expect(result[0].state).toBe("A");
  });

  it("isolated high score among low scores gets smoothed", () => {
    const result = smoothWithHMM([10, 15, 80, 12, 8]);
    expect(result[2].wasReclassified || result[2].smoothedScore < 80).toBe(true);
  });

  it("consistent high scores stay AI", () => {
    const result = smoothWithHMM([70, 75, 80, 72, 78]);
    for (const r of result) {
      expect(r.state).toBe("A");
    }
  });

  it("getSmoothedScores returns only numbers in range", () => {
    const scores = getSmoothedScores([20, 60, 80]);
    expect(scores).toHaveLength(3);
    for (const s of scores) {
      expect(typeof s).toBe("number");
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThanOrEqual(100);
    }
  });
});

// ── Document Weighting ────────────────────────────────────────────

describe("documentWeighting", () => {
  it("short text returns no adjustment", () => {
    const r = weightByDistribution("Short text.", 50);
    expect(r.adjustmentFactor).toBe(1.0);
    expect(r.adjustedScore).toBe(50);
  });

  it("very short text returns original score", () => {
    const r = weightByDistribution("Hi", 75);
    expect(r.adjustedScore).toBe(75);
  });
});

// ── ESL Pre-Classifier ────────────────────────────────────────────

describe("eslPreClassifier", () => {
  it("short text returns not ESL", () => {
    const r = classifyESL("Hi");
    expect(r.isESL).toBe(false);
    expect(r.nativenessScore).toBe(100);
  });

  it("normal French text is native", () => {
    const r = classifyESL(
      "Le chat est assis sur le tapis. Il regarde par la fenêtre avec curiosité."
    );
    expect(r.isESL).toBe(false);
    expect(r.nativenessScore).toBeGreaterThan(50);
  });

  it("ESL adjustment returns 1.0 for native", () => {
    const esl = classifyESL("C'est un texte normal.");
    expect(getESLAdjustment(esl)).toBe(1.0);
  });

  it("ESL adjustment reduces score for non-native", () => {
    const esl = { isESL: true, confidence: 0.8, nativenessScore: 20, signals: [] };
    const factor = getESLAdjustment(esl);
    expect(factor).toBeLessThan(1.0);
    expect(factor).toBeGreaterThanOrEqual(0.7);
  });
});

// ── Paraphrase Shield ─────────────────────────────────────────────

describe("paraphraseShield", () => {
  it("clean text returns no bypass", () => {
    const r = detectBypassAttempt("Ceci est un texte tout à fait normal.");
    expect(r.bypassDetected).toBe(false);
    expect(r.score).toBe(0);
  });

  it("detects zero-width characters", () => {
    const text = "Hello\u200BWorld\u200BTest";
    const r = detectBypassAttempt(text);
    expect(r.signals.find(s => s.name === "zero_width_chars")?.detected).toBe(true);
  });

  it("detects homoglyphs", () => {
    // Cyrillic а (U+0430) looks like Latin a
    const text = "The f\u0430st brown fox";
    const r = detectBypassAttempt(text);
    expect(r.signals.find(s => s.name === "homoglyphes")?.detected).toBe(true);
  });

  it("detects paraphrase patterns", () => {
    const text = "Il est important de noter que par conséquent il est important de noter que en d'autres termes.";
    const r = detectBypassAttempt(text);
    expect(r.signals.find(s => s.name === "paraphrase_patterns")?.detected).toBe(true);
  });

  it("always returns 9 signals (4 original + 2 structural + 3 wigolo-inspired heuristics)", () => {
    const r = detectBypassAttempt("some text");
    expect(r.signals).toHaveLength(9);
  });
});

// ── Mixed Classifier ──────────────────────────────────────────────

describe("mixedClassifier", () => {
  it("short text falls back to document score", () => {
    const r = classifyDocument("Too short.", 20);
    expect(r.classification).toBe("human");
  });

  it("short high score → ai", () => {
    const r = classifyDocument("AI text.", 80);
    expect(r.classification).toBe("ai");
  });

  it("returns valid structure", () => {
    const r = classifyDocument("Short.", 40);
    expect(r).toHaveProperty("classification");
    expect(r).toHaveProperty("label");
    expect(r).toHaveProperty("stdDev");
    expect(r).toHaveProperty("aiSentenceRatio");
    expect(r).toHaveProperty("sentenceCount");
    expect(r).toHaveProperty("sentenceScores");
    expect(Array.isArray(r.sentenceScores)).toBe(true);
  });
});

// ── Pipeline ─────────────────────────────────────────────────────

describe("enhanceAnalysis (pipeline)", () => {
  it("returns all 6 enhancement results + HMM", () => {
    const text = "Ceci est un texte de test. Il contient plusieurs phrases. " +
      "Chaque phrase est différente. Le résultat est cohérent.";

    const result = enhanceAnalysis(text, 45);

    expect(result).toHaveProperty("confidence");
    expect(result).toHaveProperty("mixedClassification");
    expect(result).toHaveProperty("documentWeighting");
    expect(result).toHaveProperty("esl");
    expect(result).toHaveProperty("paraphraseShield");
    expect(result).toHaveProperty("finalAdjustedScore");
    expect(result).toHaveProperty("hmmResults");
    expect(result).toHaveProperty("sentences");

    expect(result.confidence.category).toBeDefined();
    expect(result.esl.nativenessScore).toBeGreaterThanOrEqual(0);
    expect(result.paraphraseShield.score).toBeGreaterThanOrEqual(0);
    expect(result.finalAdjustedScore).toBeGreaterThanOrEqual(0);
    expect(result.finalAdjustedScore).toBeLessThanOrEqual(100);
    expect(Array.isArray(result.hmmResults)).toBe(true);
    expect(Array.isArray(result.sentences)).toBe(true);
    expect(result.hmmResults.length).toBe(result.sentences.length);
  });

  it("bypass text gets higher paraphrase score", () => {
    const cleanText = "Texte normal sans rien de suspect.";
    const r1 = enhanceAnalysis(cleanText, 30);

    const bypassText = "Il est important de noter que par conséquent en d'autres termes.";
    const r2 = enhanceAnalysis(bypassText, 30);

    expect(r2.paraphraseShield.score).toBeGreaterThan(r1.paraphraseShield.score);
  });
});
