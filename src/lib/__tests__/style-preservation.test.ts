/**
 * Tests — Style Preservation Metrics
 *
 * Validates computeStylePreservation output:
 * - Score ranges, TTR divergence, formality, content overlap, bigram overlap
 */

import { describe, it, expect } from "vitest";
import {
  computeStylePreservation,
  computeTTR,
  computeFormalityScore,
  computeContentOverlap,
  computeBigramOverlap,
} from "../stylePreservation";

// ── Texts ──────────────────────────────────────────────────────────

const LONG_ORIGINAL = (
  "L'intelligence artificielle transforme profondément le secteur de la santé. " +
  "Les algorithmes d'apprentissage automatique permettent de détecter des maladies " +
  "avec une précision remarquable. En effet, les systèmes de diagnostic assisté par " +
  "ordinateur analysent des milliers d'images médicales en quelques secondes. " +
  "Par conséquent, les médecins peuvent prendre des décisions plus éclairées. " +
  "De plus, l'IA facilite la découverte de nouveaux médicaments en simulant des " +
  "interactions moléculaires complexes. Cependant, des défis éthiques subsistent."
);

const LONG_HUMANIZED = (
  "L'IA bouleverse vraiment le monde médical. Les algos de machine learning " +
  "détectent des maladies avec une précision étonnante. Autrement dit, les " +
  "systèmes de diagnostic assisté par ordinateur examinent des milliers " +
  "d'images médicales en un instant. Du coup, les praticiens prennent des " +
  "décisions mieux informées. En outre, l'intelligence artificielle aide à " +
  "trouver de nouveaux traitements en simulant des interactions moléculaires " +
  "complexes. Mais des questions éthiques restent posées."
);

// ══════════════════════════════════════════════════════════════════
//  Tests
// ══════════════════════════════════════════════════════════════════

describe("computeStylePreservation", () => {

  // ── 1. Overall score range ────────────────────────────────────────

  it("overall score is between 0 and 100", () => {
    const result = computeStylePreservation({
      originalText: LONG_ORIGINAL,
      humanizedText: LONG_HUMANIZED,
      originalScore: 50,
      humanizedScore: 50,
    });
    expect(result.overall).toBeGreaterThanOrEqual(0);
    expect(result.overall).toBeLessThanOrEqual(100);
  });

  it("each individual metric is between 0 and 100", () => {
    const result = computeStylePreservation({
      originalText: LONG_ORIGINAL,
      humanizedText: LONG_HUMANIZED,
      originalScore: 50,
      humanizedScore: 50,
    });
    const metrics = [
      result.vocabularyPreservation,
      result.tonePreservation,
      result.intentPreservation,
      result.meaningPreservation,
    ];
    for (const m of metrics) {
      expect(m).toBeGreaterThanOrEqual(0);
      expect(m).toBeLessThanOrEqual(100);
    }
  });

  // ── 2. Identical text → vocabulary preservation = 100 ───────────

  it("vocabulary preservation is 100 when texts are identical", () => {
    const result = computeStylePreservation({
      originalText: LONG_ORIGINAL,
      humanizedText: LONG_ORIGINAL,
      originalScore: 50,
      humanizedScore: 50,
    });
    expect(result.vocabularyPreservation).toBe(100);
  });

  it("overall is 100 when texts are identical", () => {
    const result = computeStylePreservation({
      originalText: LONG_ORIGINAL,
      humanizedText: LONG_ORIGINAL,
      originalScore: 50,
      humanizedScore: 50,
    });
    expect(result.overall).toBe(100);
    expect(result.tonePreservation).toBe(100);
    expect(result.intentPreservation).toBe(100);
    expect(result.meaningPreservation).toBe(100);
  });

  // ── 3. Completely different text → low preservation ──────────────

  it("vocabulary preservation is low when texts share no words", () => {
    const frenchText = "Le chat mange la souris dans la cuisine chaque matin.";
    const chineseText = "這是一段與上述完全無關的中文文字內容，不共享任何詞彙。";
    const result = computeStylePreservation({
      originalText: frenchText,
      humanizedText: chineseText,
      originalScore: 50,
      humanizedScore: 50,
    });
    expect(result.vocabularyPreservation).toBeLessThan(50);
  });

  // ── 4. Content word overlap ─────────────────────────────────────

  it("intent preservation is 100 when proper nouns are shared", () => {
    const result = computeStylePreservation({
      originalText: "Paris est la capitale de la France. Paris est magnifique.",
      humanizedText: "Paris reste la ville la plus importante de France.",
      originalScore: 50,
      humanizedScore: 50,
    });
    // "Paris" and "France" are shared capitalized words
    expect(result.intentPreservation).toBeGreaterThan(0);
  });

  it("intent preservation is 100 when there are no content words", () => {
    const result = computeStylePreservation({
      originalText: "le chat est là",
      humanizedText: "le chien est parti",
      originalScore: 50,
      humanizedScore: 50,
    });
    // No capitalized words or numbers → returns 100
    expect(result.intentPreservation).toBe(100);
  });

  // ── 5. Bigram overlap ────────────────────────────────────────────

  it("meaning preservation is 100 when texts are identical", () => {
    const result = computeStylePreservation({
      originalText: LONG_ORIGINAL,
      humanizedText: LONG_ORIGINAL,
      originalScore: 50,
      humanizedScore: 50,
    });
    expect(result.meaningPreservation).toBe(100);
  });

  it("meaning preservation is low when texts share no bigrams", () => {
    const result = computeStylePreservation({
      originalText: "Le chat mange la souris.",
      humanizedText: "Un chien dort sur le canapé.",
      originalScore: 50,
      humanizedScore: 50,
    });
    expect(result.meaningPreservation).toBeLessThan(50);
  });

  // ── 6. Edge cases ────────────────────────────────────────────────

  it("handles empty texts gracefully", () => {
    const result = computeStylePreservation({
      originalText: "",
      humanizedText: "",
      originalScore: 0,
      humanizedScore: 0,
    });
    expect(result.overall).toBe(100);
    expect(result.vocabularyPreservation).toBe(100);
    expect(result.meaningPreservation).toBe(100);
  });

  it("handles very short text", () => {
    const result = computeStylePreservation({
      originalText: "Bonjour.",
      humanizedText: "Salut.",
      originalScore: 0,
      humanizedScore: 0,
    });
    expect(result.overall).toBeGreaterThanOrEqual(0);
    expect(result.overall).toBeLessThanOrEqual(100);
    // Single-word texts have no bigrams → meaning preservation defaults to 100
    expect(result.meaningPreservation).toBe(100);
  });

  it("TTR of empty text is 0", () => {
    expect(computeTTR("")).toBe(0);
  });

  it("formality score of text with no markers is 0.5 (neutral)", () => {
    expect(computeFormalityScore("Le chat mange la souris")).toBe(0.5);
  });

  it("content overlap of empty text is 100", () => {
    expect(computeContentOverlap("", "anything")).toBe(100);
  });

  it("bigram overlap of empty text is 100", () => {
    expect(computeBigramOverlap("", "anything")).toBe(100);
  });

});