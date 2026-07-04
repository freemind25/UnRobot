/**
 * Vague 4 Foundation Tests — AdvancedFingerprint + StyleTransfer
 */
import { describe, it, expect } from "vitest";
import { computeAdvancedFingerprint, type AdvancedFingerprint } from "../advancedFingerprint";
import { analyzeStyleTransfer, type StyleTransferOptions, type StyleTransferResult } from "../styleTransfer";

// ── Sample texts ───────────────────────────────────────────────────────────

/** A text that sounds AI-generated (formulaic, uniform sentence lengths). */
const AI_LIKE_TEXT = `Il est important de noter que cette approche permet de résoudre le problème de manière efficace. En outre, il convient de souligner que les résultats obtenus sont très significatifs. Par conséquent, il est essentiel de considérer les implications de cette découverte pour l'avenir de la recherche. De plus, il convient de mentionner que cette méthode a été validée par plusieurs études indépendantes. En effet, les données recueillies confirment les hypothèses initiales de manière convaincante.`;

/** A more human-like text with varied rhythm. */
const HUMAN_LIKE_TEXT = `J'ai pas mal réfléchi à la question. Finalement, je pense que c'est une bonne idée — mais pas sans réserves. La première chose qui me frappe, c'est l'évidence du résultat. Simple, direct. Pourquoi faire compliqué quand on peut faire simple ? Bref, je suis convaincu. Et toi, tu en penses quoi ?`;

/** A trivially short text. */
const SHORT_TEXT = "Bonjour le monde.";

// ── Tests: AdvancedFingerprint ─────────────────────────────────────────────

describe("computeAdvancedFingerprint", () => {
  it("returns all required fields", () => {
    const fp = computeAdvancedFingerprint(AI_LIKE_TEXT);

    // Core dimensions
    expect(fp).toHaveProperty("sentenceLength");
    expect(fp).toHaveProperty("vocabularyDensity");
    expect(fp).toHaveProperty("connectorRate");
    expect(fp).toHaveProperty("repetitionRate");
    expect(fp).toHaveProperty("complexity");
    expect(fp).toHaveProperty("personalMarkers");

    // Sub-profiles
    expect(fp).toHaveProperty("punctuationProfile");
    expect(fp).toHaveProperty("syntaxProfile");
    expect(fp).toHaveProperty("rhythmProfile");
    expect(fp).toHaveProperty("lexicalProfile");
  });

  it("core dimensions are in valid ranges", () => {
    const fp = computeAdvancedFingerprint(AI_LIKE_TEXT);

    expect(fp.sentenceLength).toBeGreaterThanOrEqual(0);
    expect(fp.vocabularyDensity).toBeGreaterThanOrEqual(0);
    expect(fp.vocabularyDensity).toBeLessThanOrEqual(1);
    expect(fp.connectorRate).toBeGreaterThanOrEqual(0);
    expect(fp.repetitionRate).toBeGreaterThanOrEqual(0);
    expect(fp.repetitionRate).toBeLessThanOrEqual(1);
    expect(fp.complexity).toBeGreaterThanOrEqual(0);
    expect(fp.personalMarkers).toBeGreaterThanOrEqual(0);
  });

  it("punctuationProfile values are non-negative", () => {
    const fp = computeAdvancedFingerprint(AI_LIKE_TEXT);
    const pp = fp.punctuationProfile;

    expect(pp.periods).toBeGreaterThanOrEqual(0);
    expect(pp.commas).toBeGreaterThanOrEqual(0);
    expect(pp.semicolons).toBeGreaterThanOrEqual(0);
    expect(pp.colons).toBeGreaterThanOrEqual(0);
    expect(pp.questions).toBeGreaterThanOrEqual(0);
    expect(pp.exclamations).toBeGreaterThanOrEqual(0);
    expect(pp.emDashes).toBeGreaterThanOrEqual(0);
  });

  it("syntaxProfile ratios sum to approximately 1", () => {
    const fp = computeAdvancedFingerprint(AI_LIKE_TEXT);
    const sp = fp.syntaxProfile;
    const sum = sp.subjectFirst + sp.adverbFirst + sp.conjunctionFirst + sp.prepositionFirst + sp.otherStart;
    expect(sum).toBeCloseTo(1, 1);
  });

  it("rhythmProfile values are in valid ranges", () => {
    const fp = computeAdvancedFingerprint(AI_LIKE_TEXT);
    const rp = fp.rhythmProfile;

    expect(rp.avgSentenceCV).toBeGreaterThanOrEqual(0);
    expect(rp.sentenceLengthStdDev).toBeGreaterThanOrEqual(0);
    expect(rp.alternatingRatio).toBeGreaterThanOrEqual(0);
    expect(rp.alternatingRatio).toBeLessThanOrEqual(1);
  });

  it("lexicalProfile values are in valid ranges", () => {
    const fp = computeAdvancedFingerprint(AI_LIKE_TEXT);
    const lp = fp.lexicalProfile;

    expect(lp.hapaxLegomena).toBeGreaterThanOrEqual(0);
    expect(lp.hapaxLegomena).toBeLessThanOrEqual(1);
    expect(lp.disLegomena).toBeGreaterThanOrEqual(0);
    expect(lp.disLegomena).toBeLessThanOrEqual(1);
    expect(lp.avgWordLength).toBeGreaterThanOrEqual(0);
    expect(lp.functionWordRatio).toBeGreaterThanOrEqual(0);
    expect(lp.functionWordRatio).toBeLessThanOrEqual(1);
  });

  it("AI-like text has higher connector rate than human-like text", () => {
    const aiFp = computeAdvancedFingerprint(AI_LIKE_TEXT);
    const humanFp = computeAdvancedFingerprint(HUMAN_LIKE_TEXT);
    expect(aiFp.connectorRate).toBeGreaterThan(humanFp.connectorRate);
  });

  it("human-like text has higher personalMarkers than AI-like text", () => {
    const aiFp = computeAdvancedFingerprint(AI_LIKE_TEXT);
    const humanFp = computeAdvancedFingerprint(HUMAN_LIKE_TEXT);
    expect(humanFp.personalMarkers).toBeGreaterThan(aiFp.personalMarkers);
  });

  it("handles short text without crashing", () => {
    const fp = computeAdvancedFingerprint(SHORT_TEXT);
    expect(fp.sentenceLength).toBeGreaterThanOrEqual(0);
  });

  it("handles empty text without crashing", () => {
    const fp = computeAdvancedFingerprint("");
    expect(fp.sentenceLength).toBe(0);
  });
});

// ── Tests: StyleTransfer ───────────────────────────────────────────────────

describe("analyzeStyleTransfer", () => {
  it("returns the original text unchanged in the result", () => {
    const targetFp = computeAdvancedFingerprint(HUMAN_LIKE_TEXT);
    const options: StyleTransferOptions = {
      targetFingerprint: targetFp,
      intensity: 50,
      preserveMeaning: true,
    };
    const result = analyzeStyleTransfer(AI_LIKE_TEXT, options);
    expect(result.originalText).toBe(AI_LIKE_TEXT);
  });

  it("generates suggestions for AI-like text vs human-like target", () => {
    const targetFp = computeAdvancedFingerprint(HUMAN_LIKE_TEXT);
    const options: StyleTransferOptions = {
      targetFingerprint: targetFp,
      intensity: 80,
      preserveMeaning: true,
    };
    const result = analyzeStyleTransfer(AI_LIKE_TEXT, options);
    // AI-like text should differ from human target, producing suggestions
    expect(result.suggestions.length).toBeGreaterThan(0);
  });

  it("each suggestion has valid structure", () => {
    const targetFp = computeAdvancedFingerprint(HUMAN_LIKE_TEXT);
    const options: StyleTransferOptions = {
      targetFingerprint: targetFp,
      intensity: 100,
      preserveMeaning: true,
    };
    const result = analyzeStyleTransfer(AI_LIKE_TEXT, options);

    for (const s of result.suggestions) {
      expect(["sentence_reorder", "connector_add", "connector_remove", "punctuation_adjust", "word_substitute"]).toContain(s.type);
      expect(typeof s.location).toBe("number");
      expect(typeof s.original).toBe("string");
      expect(typeof s.suggestion).toBe("string");
      expect(typeof s.rationale).toBe("string");
      expect(s.location).toBeGreaterThanOrEqual(0);
    }
  });

  it("estimatedStyleDistance is 0 when comparing a text to itself", () => {
    const fp = computeAdvancedFingerprint(AI_LIKE_TEXT);
    const options: StyleTransferOptions = {
      targetFingerprint: fp,
      intensity: 50,
      preserveMeaning: true,
    };
    const result = analyzeStyleTransfer(AI_LIKE_TEXT, options);
    expect(result.estimatedStyleDistance).toBe(0);
    expect(result.suggestions).toHaveLength(0);
  });

  it("estimatedStyleDistance is 0 for human text compared to its own fingerprint", () => {
    const fp = computeAdvancedFingerprint(HUMAN_LIKE_TEXT);
    const options: StyleTransferOptions = {
      targetFingerprint: fp,
      intensity: 50,
      preserveMeaning: true,
    };
    const result = analyzeStyleTransfer(HUMAN_LIKE_TEXT, options);
    expect(result.estimatedStyleDistance).toBe(0);
  });

  it("estimatedStyleDistance is between 0 and 100", () => {
    const targetFp = computeAdvancedFingerprint(HUMAN_LIKE_TEXT);
    const options: StyleTransferOptions = {
      targetFingerprint: targetFp,
      intensity: 50,
      preserveMeaning: true,
    };
    const result = analyzeStyleTransfer(AI_LIKE_TEXT, options);
    expect(result.estimatedStyleDistance).toBeGreaterThanOrEqual(0);
    expect(result.estimatedStyleDistance).toBeLessThanOrEqual(100);
  });

  it("does not modify the original text in any way", () => {
    const targetFp = computeAdvancedFingerprint(HUMAN_LIKE_TEXT);
    const options: StyleTransferOptions = {
      targetFingerprint: targetFp,
      intensity: 100,
      preserveMeaning: true,
    };
    const originalCopy = AI_LIKE_TEXT;
    analyzeStyleTransfer(AI_LIKE_TEXT, options);
    // String is immutable in JS, but we verify the function returns the original
    const result = analyzeStyleTransfer(AI_LIKE_TEXT, options);
    expect(result.originalText).toBe(originalCopy);
  });

  it("intensity=0 still returns result but fewer suggestions", () => {
    const targetFp = computeAdvancedFingerprint(HUMAN_LIKE_TEXT);
    const highResult = analyzeStyleTransfer(AI_LIKE_TEXT, {
      targetFingerprint: targetFp,
      intensity: 100,
      preserveMeaning: true,
    });
    const lowResult = analyzeStyleTransfer(AI_LIKE_TEXT, {
      targetFingerprint: targetFp,
      intensity: 0,
      preserveMeaning: true,
    });
    // Low intensity should produce ≤ as many suggestions as high intensity
    expect(lowResult.suggestions.length).toBeLessThanOrEqual(
      highResult.suggestions.length
    );
  });
});