// @ts-nocheck
//
import { describe, it, expect } from "vitest";
import { inspectSentence } from "../sentenceInspector";
import type { SentenceTimelineEntry } from "../forensicsV2";
import type { AIAnalysisResult, AnalysisDetail } from "../textAnalysis";

/* ── Helpers ────────────────────────────────────────────────────── */

function makeEntry(overrides: Partial<SentenceTimelineEntry> & { text: string }): SentenceTimelineEntry {
  return {
    sentenceId: 0,
    text: overrides.text,
    aiScore: 0,
    startOffset: 0,
    endOffset: overrides.text.length,
    wordCount: overrides.text.split(/\s+/).filter(Boolean).length,
    patternCount: 0,
    details: [],
    status: "clean",
    ...overrides,
  };
}

function makeAnalysis(overrides?: Partial<AIAnalysisResult>): AIAnalysisResult {
  return {
    score: 50,
    perplexityScore: 50,
    burstinessScore: 50,
    transitionScore: 50,
    perfectionScore: 50,
    voiceScore: 50,
    vocabularyScore: 50,
    depthScore: 50,
    structureScore: 50,
    semanticRepetitionScore: 50,
    personalizationScore: 50,
    paraphraseScore: 50,
    styleScore: 50,
    paragraphBalanceScore: 50,
    entropyScore: 50,
    compressionRatioScore: 50,
    zipfScore: 50,
    passiveVoiceScore: 50,
    humanizationScore: 50,
    sucksScore: 50,
    patternCount: 0,
    checklist: [],
    details: [],
    styleFingerprint: { sentenceLength: 15, vocabularyDensity: 0.7, connectorRate: 0.1, repetitionRate: 0.1, complexity: 0.5, personalMarkers: 0.2 },
    classification: "human",
    classificationLabel: "Humain probable",
    humanizationDetection: null,
    forensicsScore: 50,
    forensics: null,
    ...overrides,
  };
}

function makeDetail(overrides: Partial<AnalysisDetail>): AnalysisDetail {
  return {
    category: "transition",
    issue: "Test issue",
    severity: "low",
    confidence: 60,
    ...overrides,
  };
}

/* ── Tests ──────────────────────────────────────────────────────── */

describe("inspectSentence", () => {
  it("computes word count for a simple sentence", () => {
    const entry = makeEntry({ text: "Le chat est sur le tapis." });
    const analysis = makeAnalysis();
    const result = inspectSentence(entry, analysis);

    expect(result.metrics.wordCount).toBe(6);
  });

  it("computes average word length correctly", () => {
    // "abc" (3) + "de" (2) + "fghij" (5) = 10 / 3 = 3.33
    const entry = makeEntry({ text: "abc de fghij." });
    const analysis = makeAnalysis();
    const result = inspectSentence(entry, analysis);

    expect(result.metrics.avgWordLength).toBeCloseTo(3.33, 1);
  });

  it("detects FR connectors in a sentence", () => {
    const entry = makeEntry({ text: "En effet, cependant c'est bien." });
    const analysis = makeAnalysis();
    const result = inspectSentence(entry, analysis);

    expect(result.metrics.connectorCount).toBeGreaterThanOrEqual(2);
  });

  it("detects EN connectors in a sentence", () => {
    const entry = makeEntry({ text: "However, moreover this is fine." });
    const analysis = makeAnalysis();
    const result = inspectSentence(entry, analysis);

    expect(result.metrics.connectorCount).toBeGreaterThanOrEqual(2);
  });

  it("detects first person French pronouns (je, nous)", () => {
    const entry = makeEntry({ text: "Je pense que nous devons agir." });
    const analysis = makeAnalysis();
    const result = inspectSentence(entry, analysis);

    expect(result.metrics.firstPersonCount).toBeGreaterThanOrEqual(2);
  });

  it("detects first person English pronouns (I, we)", () => {
    const entry = makeEntry({ text: "I think we should go home now." });
    const analysis = makeAnalysis();
    const result = inspectSentence(entry, analysis);

    expect(result.metrics.firstPersonCount).toBeGreaterThanOrEqual(2);
  });

  it("detects question mark", () => {
    const entry = makeEntry({ text: "Est-ce que ça va bien ?" });
    const analysis = makeAnalysis();
    const result = inspectSentence(entry, analysis);

    expect(result.metrics.hasQuestion).toBe(true);
    expect(result.metrics.hasExclamation).toBe(false);
  });

  it("detects exclamation mark", () => {
    const entry = makeEntry({ text: "C'est incroyable !" });
    const analysis = makeAnalysis();
    const result = inspectSentence(entry, analysis);

    expect(result.metrics.hasExclamation).toBe(true);
    expect(result.metrics.hasQuestion).toBe(false);
  });

  it("detects semicolon", () => {
    const entry = makeEntry({ text: "Il est parti ; je suis resté." });
    const analysis = makeAnalysis();
    const result = inspectSentence(entry, analysis);

    expect(result.metrics.hasSemicolon).toBe(true);
  });

  it("computes vocabulary density 1.0 when all words are unique", () => {
    const entry = makeEntry({ text: "Le chat dort sur le grand tapis." });
    const analysis = makeAnalysis();
    const result = inspectSentence(entry, analysis);

    // "le" appears twice, so density < 1
    // Let's make all unique
    const entry2 = makeEntry({ text: "Un chat dort sur grand tapis." });
    const result2 = inspectSentence(entry2, analysis);

    expect(result2.metrics.vocabularyDensity).toBe(1.0);
  });

  it("computes vocabulary density correctly for repeated words", () => {
    // "le le le le le" = 5 words, 1 unique => 1/5 = 0.2
    const entry = makeEntry({ text: "le le le le le." });
    const analysis = makeAnalysis();
    const result = inspectSentence(entry, analysis);

    expect(result.metrics.vocabularyDensity).toBeCloseTo(0.2);
  });

  it("extracts triggered patterns from details with confidence >= 50", () => {
    const details = [
      makeDetail({ confidence: 80, severity: "high", category: "perfection", issue: "Trop parfait" }),
      makeDetail({ confidence: 30, severity: "low", category: "vocabulary", issue: "Vocabulaire pauvre" }),
      makeDetail({ confidence: 60, severity: "medium", category: "transition", issue: "Trop de connecteurs" }),
    ];
    const entry = makeEntry({ text: "Cependant, en effet c'est très bien fait.", details, patternCount: 3, aiScore: 80, status: "flagged" });
    const analysis = makeAnalysis();
    const result = inspectSentence(entry, analysis);

    // Only 2 of 3 have confidence >= 50
    expect(result.triggeredPatterns).toHaveLength(2);
    // Sorted by severity: high first
    expect(result.triggeredPatterns[0].severity).toBe("high");
    expect(result.triggeredPatterns[1].severity).toBe("medium");
  });

  it("returns empty triggered patterns when details are empty", () => {
    const entry = makeEntry({ text: "Une phrase simple.", details: [] });
    const analysis = makeAnalysis();
    const result = inspectSentence(entry, analysis);

    expect(result.triggeredPatterns).toHaveLength(0);
  });

  it("returns non-empty suggestions for flagged sentences", () => {
    const entry = makeEntry({
      text: "Cependant, en effet je pense que nous devons réfléchir attentivement.",
      status: "flagged",
      details: [
        makeDetail({ confidence: 80, severity: "high", category: "perfection", issue: "Trop parfait" }),
      ],
    });
    const analysis = makeAnalysis();
    const result = inspectSentence(entry, analysis);

    expect(result.suggestions.length).toBeGreaterThanOrEqual(3);
  });

  it("handles single word sentence", () => {
    const entry = makeEntry({ text: "Bonjour." });
    const analysis = makeAnalysis();
    const result = inspectSentence(entry, analysis);

    expect(result.metrics.wordCount).toBe(1);
    expect(result.metrics.avgWordLength).toBeCloseTo(7);
    expect(result.metrics.vocabularyDensity).toBe(1.0);
  });

  it("handles empty details gracefully", () => {
    const entry = makeEntry({ text: "Une phrase normale.", details: [], patternCount: 0, aiScore: 0, status: "clean" });
    const analysis = makeAnalysis();
    const result = inspectSentence(entry, analysis);

    expect(result.triggeredPatterns).toHaveLength(0);
    expect(result.suggestions).toBeDefined();
  });

  it("detects startsWithConnector for sentences starting with connectors", () => {
    const entry = makeEntry({ text: "De plus, c'est une bonne chose." });
    const analysis = makeAnalysis();
    const result = inspectSentence(entry, analysis);

    expect(result.metrics.startsWithConnector).toBe(true);
  });

  it("detects endsWithAdverb for sentences ending with -ment", () => {
    const entry = makeEntry({ text: "Il a répondu poliment." });
    const analysis = makeAnalysis();
    const result = inspectSentence(entry, analysis);

    expect(result.metrics.endsWithAdverb).toBe(true);
  });

  it("detects endsWithAdverb for sentences ending with -ly", () => {
    const entry = makeEntry({ text: "He responded quickly." });
    const analysis = makeAnalysis();
    const result = inspectSentence(entry, analysis);

    expect(result.metrics.endsWithAdverb).toBe(true);
  });

  it("suggestions are capped at 5", () => {
    const entry = makeEntry({
      text: "Cependant, en effet je pense que nous devons réfléchir attentivement ; cela est très long et il faut le découper, or cela est nécessairement vrai.",
      status: "flagged",
      details: [
        makeDetail({ confidence: 80, severity: "high", category: "perfection", issue: "Trop parfait" }),
        makeDetail({ confidence: 80, severity: "high", category: "transition", issue: "Transitions" }),
        makeDetail({ confidence: 80, severity: "high", category: "burstiness", issue: "Burstiness" }),
        makeDetail({ confidence: 80, severity: "high", category: "vocabulary", issue: "Vocabulaire" }),
        makeDetail({ confidence: 80, severity: "high", category: "voice", issue: "Voix" }),
      ],
    });
    const analysis = makeAnalysis();
    const result = inspectSentence(entry, analysis);

    expect(result.suggestions.length).toBeLessThanOrEqual(5);
  });
});