/**
 * Tests — Style Preservation Metrics
 *
 * Validates computeStylePreservation output:
 * - Score ranges, Jaccard logic, fingerprint drift, word classification, edge cases
 */
// @ts-nocheck

//

import { describe, it, expect } from "vitest";
import { computeStylePreservation } from "../stylePreservation";
import { analyzeText, type AIAnalysisResult } from "../textAnalysis";

// ── Helpers ────────────────────────────────────────────────────────

/** Build a minimal AIAnalysisResult with a given styleFingerprint. */
function makeAnalysis(fp: Partial<AIAnalysisResult['styleFingerprint']> = {}): AIAnalysisResult {
  return analyzeText(
    "Ceci est un texte de test suffisamment long pour que l'analyse puisse produire des résultats significatifs. " +
    "Il contient plusieurs phrases avec des mots variés comme développement, architecture, performance, " +
    "optimisation, algorithme, structure, fonctionnalité, implémentation, intégration et validation. " +
    "De plus, on y trouve des connecteurs logiques et une certaine régularité dans la construction des phrases."
  );
}

/** Override specific fingerprint values on a real analysis result. */
function patchFingerprint(
  analysis: AIAnalysisResult,
  overrides: Partial<AIAnalysisResult['styleFingerprint']>,
): AIAnalysisResult {
  return {
    ...analysis,
    styleFingerprint: { ...analysis.styleFingerprint, ...overrides },
  };
}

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
    const origAnalysis = makeAnalysis();
    const humAnalysis = patchFingerprint(origAnalysis, {
      sentenceLength: origAnalysis.styleFingerprint.sentenceLength + 5,
    });
    const result = computeStylePreservation(LONG_ORIGINAL, LONG_HUMANIZED, origAnalysis, humAnalysis);
    expect(result.overallPreservation).toBeGreaterThanOrEqual(0);
    expect(result.overallPreservation).toBeLessThanOrEqual(100);
  });

  it("each individual metric is between 0 and 100", () => {
    const origAnalysis = makeAnalysis();
    const humAnalysis = makeAnalysis();
    const result = computeStylePreservation(LONG_ORIGINAL, LONG_HUMANIZED, origAnalysis, humAnalysis);
    const metrics = [
      result.sentenceLengthPreservation,
      result.vocabularyPreservation,
      result.tonePreservation,
      result.complexityPreservation,
    ];
    for (const m of metrics) {
      expect(m).toBeGreaterThanOrEqual(0);
      expect(m).toBeLessThanOrEqual(100);
    }
  });

  // ── 2. Identical text → vocabulary preservation = 100 ───────────

  it("vocabulary preservation is 100 when texts are identical", () => {
    const analysis = makeAnalysis();
    const result = computeStylePreservation(LONG_ORIGINAL, LONG_ORIGINAL, analysis, analysis);
    expect(result.vocabularyPreservation).toBe(100);
  });

  it("overall is 100 when texts and fingerprints are identical", () => {
    const analysis = makeAnalysis();
    const result = computeStylePreservation(LONG_ORIGINAL, LONG_ORIGINAL, analysis, analysis);
    expect(result.overallPreservation).toBe(100);
    expect(result.sentenceLengthPreservation).toBe(100);
    expect(result.tonePreservation).toBe(100);
    expect(result.complexityPreservation).toBe(100);
  });

  // ── 3. Completely different text → low preservation ──────────────

  it("vocabulary preservation is low when texts share no words", () => {
    const frenchText = "Le chat mange la souris dans la cuisine chaque matin.";
    const chineseText = "這是一段與上述完全無關的中文文字內容，不共享任何詞彙。";
    const analysisFr = makeAnalysis();
    const analysisZh = patchFingerprint(analysisFr, {
      sentenceLength: 0,
      vocabularyDensity: 0,
      connectorRate: 0,
      repetitionRate: 0,
      complexity: 0,
      personalMarkers: 0,
    });
    const result = computeStylePreservation(frenchText, chineseText, analysisFr, analysisZh);
    expect(result.vocabularyPreservation).toBeLessThan(10);
  });

  // ── 4. Fingerprint drift direction ───────────────────────────────

  it("fingerprint drift shows positive delta when value increases", () => {
    const origAnalysis = makeAnalysis();
    const humAnalysis = patchFingerprint(origAnalysis, {
      sentenceLength: origAnalysis.styleFingerprint.sentenceLength + 10,
    });
    const result = computeStylePreservation(LONG_ORIGINAL, LONG_HUMANIZED, origAnalysis, humAnalysis);
    const sentDrift = result.fingerprintDrift.find(d => d.dimension === 'Longueur de phrase');
    expect(sentDrift).toBeDefined();
    expect(sentDrift!.delta).toBeGreaterThan(0);
    expect(sentDrift!.before).toBeLessThan(sentDrift!.after);
  });

  it("fingerprint drift shows negative delta when value decreases", () => {
    const origAnalysis = makeAnalysis();
    const humAnalysis = patchFingerprint(origAnalysis, {
      vocabularyDensity: Math.max(0, origAnalysis.styleFingerprint.vocabularyDensity - 0.1),
    });
    const result = computeStylePreservation(LONG_ORIGINAL, LONG_HUMANIZED, origAnalysis, humAnalysis);
    const vdDrift = result.fingerprintDrift.find(d => d.dimension === 'Densité lexicale');
    expect(vdDrift).toBeDefined();
    expect(vdDrift!.delta).toBeLessThan(0);
  });

  it("fingerprint drift has 6 dimensions", () => {
    const origAnalysis = makeAnalysis();
    const humAnalysis = makeAnalysis();
    const result = computeStylePreservation(LONG_ORIGINAL, LONG_HUMANIZED, origAnalysis, humAnalysis);
    expect(result.fingerprintDrift).toHaveLength(6);
  });

  // ── 5. Word classification (preserved / lost / added) ────────────

  it("preserved words exist when texts share vocabulary", () => {
    const analysis = makeAnalysis();
    const result = computeStylePreservation(LONG_ORIGINAL, LONG_HUMANIZED, analysis, analysis);
    // Both texts share many French words
    expect(result.preservedWords.length).toBeGreaterThan(0);
    // "l'intelligence", "intelligence", "artificielle", etc.
  });

  it("lost words contains words only in original", () => {
    const orig = "Le développement durable nécessite une approche multidimensionnelle.";
    const hum = "La croissance verte demande une vision globale.";
    const analysis = makeAnalysis();
    const result = computeStylePreservation(orig, hum, analysis, analysis);
    // "développement", "durable", "multidimensionnelle" should be lost
    expect(result.lostWords.length).toBeGreaterThan(0);
  });

  it("added words contains words only in humanized", () => {
    const orig = "Le développement durable nécessite une approche multidimensionnelle.";
    const hum = "La croissance verte demande une vision globale et écologique.";
    const analysis = makeAnalysis();
    const result = computeStylePreservation(orig, hum, analysis, analysis);
    // "croissance", "verte", "vision", "globale", "écologique" should be added
    expect(result.addedWords.length).toBeGreaterThan(0);
  });

  it("word lists are capped at 20", () => {
    const orig = "a1 b2 c3 d4 e5 f6 g7 h8 i9 j10 k11 l12 m13 n14 o15 p16 q17 r18 s19 t20 u21 v22 w23 x24 y25 z26";
    const hum = "z26 y25 x24 w23 v22";
    const analysis = makeAnalysis();
    const result = computeStylePreservation(orig, hum, analysis, analysis);
    expect(result.preservedWords.length).toBeLessThanOrEqual(20);
    expect(result.lostWords.length).toBeLessThanOrEqual(20);
    expect(result.addedWords.length).toBeLessThanOrEqual(20);
  });

  // ── 6. Edge cases ────────────────────────────────────────────────

  it("handles empty texts gracefully", () => {
    const analysis = makeAnalysis();
    const emptyAnalysis = patchFingerprint(analysis, {
      sentenceLength: 0,
      vocabularyDensity: 0,
      connectorRate: 0,
      repetitionRate: 0,
      complexity: 0,
      personalMarkers: 0,
    });
    const result = computeStylePreservation("", "", emptyAnalysis, emptyAnalysis);
    expect(result.overallPreservation).toBe(100);
    expect(result.preservedWords).toHaveLength(0);
    expect(result.lostWords).toHaveLength(0);
    expect(result.addedWords).toHaveLength(0);
  });

  it("handles very short text", () => {
    const analysis = makeAnalysis();
    const result = computeStylePreservation("Bonjour.", "Salut.", analysis, analysis);
    expect(result.overallPreservation).toBeGreaterThanOrEqual(0);
    expect(result.overallPreservation).toBeLessThanOrEqual(100);
    // "Bonjour" and "Salut" share no words → low vocab preservation
    expect(result.vocabularyPreservation).toBe(0);
  });

});