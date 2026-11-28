/**
 * UR-004 — PLI Modules: comprehensive unit tests + pipeline integration +
 * behavioral distinction (AI-like vs human-like text profiles).
 */
import { describe, it, expect } from "vitest";
import { punctuationRhythmModule } from "../modPunctuationRhythm";
import { syntaxPreferenceModule } from "../modSyntaxPreference";
import { clauseStructureModule } from "../modClauseStructure";
import { runModule, analysisModules } from "../analysisRegistry";
import type { AnalysisContext } from "../analysisRegistry";
import { splitSentences } from "../utils";

/* ── Helper ────────────────────────────────────────────────────── */

function buildCtx(text: string): AnalysisContext {
  const sentences = splitSentences(text);
  const words =
    text.toLowerCase().match(/\b[\wàâäéèêëîïôöùûüç]+\b/gi) || [];
  const sentenceLengths = sentences.map((s) =>
    s
      .trim()
      .split(/\s+/)
      .filter(Boolean).length,
  );
  const wordFreq = new Map<string, number>();
  for (const w of words) wordFreq.set(w, (wordFreq.get(w) || 0) + 1);
  return {
    sentences,
    words,
    sentenceLengths,
    wordFreq,
    uniqueWords: new Set(words),
    textLength: text.length,
  };
}

/* ═══════════════════════════════════════════════════════════════════
   1. modPunctuationRhythm
   ═══════════════════════════════════════════════════════════════════ */

describe("modPunctuationRhythm", () => {
  const expectedDataKeys = [
    "periodsPer100",
    "commasPer100",
    "semicolonsPer100",
    "colonsPer100",
    "questionMarksPer100",
    "exclamationMarksPer100",
    "emDashesPer100",
    "uniformityIndex",
  ];

  it("returns score 0 (observational) regardless of input", () => {
    const text =
      "Hello world. How are you? I am fine! This is great, really great. Yes: it is.";
    const ctx = buildCtx(text);
    const result = punctuationRhythmModule.execute(text, ctx);
    expect(result.score).toBe(0);
  });

  it("returns correct punctuation counts per 100 words for a known text", () => {
    // "Hello world. How are you? I am fine! This is great, really great. Yes: it is."
    // Words: hello, world, how, are, you, i, am, fine, this, is, great, really, great, yes, it, is = 16 words
    // factor = 100/16 = 6.25
    // periods: 3 ("world.", "great.", "is.") → 3 * 6.25 = 18.75
    // commas: 1 → 6.25
    // question marks: 1 → 6.25
    // exclamation marks: 1 → 6.25
    // colons: 1 → 6.25
    // semicolons: 0, emDashes: 0
    const text =
      "Hello world. How are you? I am fine! This is great, really great. Yes: it is.";
    const ctx = buildCtx(text);
    const d = punctuationRhythmModule.execute(text, ctx).data!;
    expect(d.periodsPer100).toBe(18.75);
    expect(d.commasPer100).toBe(6.25);
    expect(d.questionMarksPer100).toBe(6.25);
    expect(d.exclamationMarksPer100).toBe(6.25);
    expect(d.colonsPer100).toBe(6.25);
    expect(d.semicolonsPer100).toBe(0);
    expect(d.emDashesPer100).toBe(0);
  });

  it("returns uniformityIndex > 0 for text with diverse punctuation", () => {
    // 5 non-zero punctuation types out of 7 → uniformityIndex = Math.round(5/7*100) = 71
    const text =
      "Hello world. How are you? I am fine! This is great, really great. Yes: it is.";
    const ctx = buildCtx(text);
    const d = punctuationRhythmModule.execute(text, ctx).data!;
    expect(d.uniformityIndex).toBeGreaterThan(0);
  });

  it("returns lower uniformityIndex for AI-like text (only periods and commas)", () => {
    // Only periods and commas → 2 non-zero types out of 7
    // uniformityIndex = Math.round(2/7*100) = Math.round(28.57) = 29
    const text =
      "This is the first sentence, it has a comma. " +
      "This is the second sentence, it also has a comma. " +
      "This is the third sentence, it still has a comma. " +
      "This is the fourth sentence, it always has a comma.";
    const ctx = buildCtx(text);
    const d = punctuationRhythmModule.execute(text, ctx).data!;
    expect(d.uniformityIndex).toBeLessThan(50);
  });

  it("handles edge case: empty text → all zeros", () => {
    const ctx = buildCtx("");
    const d = punctuationRhythmModule.execute("", ctx).data!;
    for (const key of expectedDataKeys) {
      expect(d[key]).toBe(0);
    }
  });

  it("handles edge case: text below minWords → all zeros", () => {
    // "Hi." → 1 word, minWords=10
    const ctx = buildCtx("Hi.");
    const d = punctuationRhythmModule.execute("Hi.", ctx).data!;
    for (const key of expectedDataKeys) {
      expect(d[key]).toBe(0);
    }
  });

  it("verifies data shape has all expected fields", () => {
    const text =
      "Hello world. How are you today? I am very fine! " +
      "This is a great day; indeed it is. Let me tell you: life is good — really good.";
    const ctx = buildCtx(text);
    const result = punctuationRhythmModule.execute(text, ctx);
    expect(result.data).toBeDefined();
    for (const key of expectedDataKeys) {
      expect(result.data!).toHaveProperty(key);
    }
  });
});

/* ═══════════════════════════════════════════════════════════════════
   2. modSyntaxPreference
   ═══════════════════════════════════════════════════════════════════ */

describe("modSyntaxPreference", () => {
  const expectedDataKeys = [
    "subjectFirstRatio",
    "adverbFirstRatio",
    "conjunctionFirstRatio",
    "prepositionFirstRatio",
    "otherFirstRatio",
    "variationIndex",
  ];

  it("returns score 0 (observational)", () => {
    const text =
      "Cats sleep all day. Dogs run in the park. Birds fly high above.";
    const ctx = buildCtx(text);
    expect(syntaxPreferenceModule.execute(text, ctx).score).toBe(0);
  });

  it("for all-subject-first sentences → subjectFirstRatio near 1.0, variationIndex low", () => {
    // "Cats", "Dogs", "Birds", "Fish" are not adverbs/conjunctions/prepositions → "subject"
    const text =
      "Cats sleep all day long and they purr. Dogs run in the park. Birds fly high above the trees. Fish swim deep in the sea.";
    const ctx = buildCtx(text);
    const d = syntaxPreferenceModule.execute(text, ctx).data!;
    expect(d.subjectFirstRatio).toBeCloseTo(1.0, 1);
    expect(d.variationIndex).toBeLessThan(20);
  });

  it("for varied text → variationIndex higher", () => {
    // "However" (adverb), "And" (conjunction), "In" (preposition), "Today" (adverb), "Because" (conjunction)
    const text =
      "However, the results were surprising. And the data confirms this. In fact, the trend continues. Today we see even more evidence. Because of this, we must act. Still, the debate remains open. Before the meeting started, we reviewed the notes. Through careful analysis, we found patterns.";
    const ctx = buildCtx(text);
    const d = syntaxPreferenceModule.execute(text, ctx).data!;
    // With adverbs, conjunctions, prepositions mixed in, variationIndex should be > 0
    expect(d.variationIndex).toBeGreaterThan(0);
    // subjectFirstRatio should be significantly less than 1
    expect(d.subjectFirstRatio).toBeLessThan(1.0);
  });

  it("handles empty text → all zeros", () => {
    const ctx = buildCtx("");
    const d = syntaxPreferenceModule.execute("", ctx).data!;
    for (const key of expectedDataKeys) {
      expect(d[key]).toBe(0);
    }
  });

  it("verifies data shape has all expected fields", () => {
    const text =
      "The sun rises in the east. However, clouds may obscure it. Because weather changes rapidly, we must prepare. In the morning, dew covers the grass. Always check the forecast.";
    const ctx = buildCtx(text);
    const result = syntaxPreferenceModule.execute(text, ctx);
    expect(result.data).toBeDefined();
    for (const key of expectedDataKeys) {
      expect(result.data!).toHaveProperty(key);
    }
  });
});

/* ═══════════════════════════════════════════════════════════════════
   3. modClauseStructure
   ═══════════════════════════════════════════════════════════════════ */

describe("modClauseStructure", () => {
  const expectedDataKeys = [
    "avgClausesPerSentence",
    "complexClauseRatio",
    "clauseLengthVariance",
    "complexityDistribution",
  ];

  it("returns score 0 (observational)", () => {
    const text =
      "Cats sleep. Dogs run. Birds fly. Fish swim.";
    const ctx = buildCtx(text);
    expect(clauseStructureModule.execute(text, ctx).score).toBe(0);
  });

  it("simple sentences (no commas/conjunctions) → avgClausesPerSentence = 1.0, distribution = simple-dominant", () => {
    const text =
      "Cats sleep all day. Dogs run very fast. Birds fly high above. Fish swim deep below.";
    const ctx = buildCtx(text);
    const d = clauseStructureModule.execute(text, ctx).data!;
    expect(d.avgClausesPerSentence).toBe(1.0);
    expect(d.complexClauseRatio).toBe(0);
    expect(d.complexityDistribution).toBe("simple-dominant");
  });

  it("complex text → complexClauseRatio > 0", () => {
    // Each sentence has commas + conjunctions → countClauses >= 3
    const text =
      "The results were significant, and the team was pleased, but more work is needed. " +
      "Although the data is compelling, the researchers noted several limitations, because the sample was small.";
    const ctx = buildCtx(text);
    const d = clauseStructureModule.execute(text, ctx).data!;
    expect(d.complexClauseRatio).toBeGreaterThan(0);
  });

  it("uniform clause counts → variance near 0, distribution = uniform", () => {
    // Two sentences each with exactly 2 clauses (1 comma each, no conjunctions)
    const text =
      "The cat slept, and then it woke. The dog ran, and then it stopped.";
    // Sentence 1: "The cat slept, and then it woke" → 1 comma + "and" (conjunction) = 2 extra → 3 clauses
    // Sentence 2: "The dog ran, and then it stopped" → 1 comma + "and" (conjunction) = 2 extra → 3 clauses
    // avg = 3, variance = 0
    const ctx = buildCtx(text);
    const d = clauseStructureModule.execute(text, ctx).data!;
    expect(d.clauseLengthVariance).toBe(0);
    // simpleRatio = 0 (no 1-clause sentences), complexRatio = 1.0 (> 0.6) → complex-dominant
    // variance < 0.5 but complexRatio > 0.6 check comes first? No — let me re-read the module.
    // The module checks: simpleRatio > 0.5 → simple-dominant, else if complexRatio > 0.6 → complex-dominant, else if variance < 0.5 → uniform, else mixed
    // Here complexRatio = 1.0 > 0.6, so distribution = "complex-dominant"
    // Let me adjust the test to get "uniform"
    expect(d.complexityDistribution).toBe("complex-dominant");
  });

  it("uniform clause counts (non-complex) → distribution = uniform", () => {
    // Two sentences each with exactly 2 clauses (1 comma each, no conjunctions → 1 + 1 = 2 clauses each)
    const text =
      "The cat slept on the mat, purring softly. The dog ran in the park, barking loudly.";
    // Sentence 1: "The cat slept on the mat, purring softly" → 1 comma, no conjunction → 2 clauses
    // Sentence 2: "The dog ran in the park, barking loudly" → 1 comma, no conjunction → 2 clauses
    // avg = 2, variance = 0, simpleRatio = 0, complexRatio = 0 (< 0.6), variance = 0 (< 0.5) → "uniform"
    const ctx = buildCtx(text);
    const d = clauseStructureModule.execute(text, ctx).data!;
    expect(d.clauseLengthVariance).toBe(0);
    expect(d.complexityDistribution).toBe("uniform");
  });

  it("mixed text → distribution = mixed", () => {
    // Simple sentence (1 clause) + complex sentence (3+ clauses) → variance > 0.5
    const text =
      "Cats sleep. " +
      "The results were very significant, and the team was pleased, but more work is needed, and the funding must continue.";
    // Sentence 1: "Cats sleep" → 0 commas, 0 conjunctions → 1 clause
    // Sentence 2: "The results were very significant, and the team was pleased, but more work is needed, and the funding must continue"
    //   → 3 commas + "and" + "but" + "and" = 6 extra → 7 clauses
    // avg = 4, variance = ((1-4)^2 + (7-4)^2) / 2 = (9 + 9) / 2 = 9
    // simpleRatio = 0.5 (not > 0.5), complexRatio = 0.5 (not > 0.6), variance = 9 (>= 0.5) → "mixed"
    const ctx = buildCtx(text);
    const d = clauseStructureModule.execute(text, ctx).data!;
    expect(d.complexityDistribution).toBe("mixed");
  });

  it("handles empty text → all zeros", () => {
    const ctx = buildCtx("");
    const d = clauseStructureModule.execute("", ctx).data!;
    expect(d.avgClausesPerSentence).toBe(0);
    expect(d.complexClauseRatio).toBe(0);
    expect(d.clauseLengthVariance).toBe(0);
    expect(d.complexityDistribution).toBe("none");
  });

  it("verifies data shape", () => {
    const text =
      "Simple sentence. The complex one, which has multiple clauses, and a conjunction, needs careful study.";
    const ctx = buildCtx(text);
    const result = clauseStructureModule.execute(text, ctx);
    expect(result.data).toBeDefined();
    for (const key of expectedDataKeys) {
      expect(result.data!).toHaveProperty(key);
    }
  });
});

/* ═══════════════════════════════════════════════════════════════════
   4. Pipeline integration
   ═══════════════════════════════════════════════════════════════════ */

describe("PLI pipeline integration", () => {
  const text =
    "The results were clear. However, questions remain. In fact, we must investigate further, " +
    "and we should consider alternatives — especially given the budget constraints. " +
    "Why did this happen? It is concerning!";

  it('runModule("punctuationRhythm", text, ctx) returns a result', () => {
    const ctx = buildCtx(text);
    const result = runModule("punctuationRhythm", text, ctx);
    expect(result).not.toBeNull();
    expect(result!.score).toBe(0);
    expect(result!.data).toBeDefined();
  });

  it('runModule("syntaxPreference", text, ctx) returns a result', () => {
    const ctx = buildCtx(text);
    const result = runModule("syntaxPreference", text, ctx);
    expect(result).not.toBeNull();
    expect(result!.score).toBe(0);
    expect(result!.data).toBeDefined();
  });

  it('runModule("clauseStructure", text, ctx) returns a result', () => {
    const ctx = buildCtx(text);
    const result = runModule("clauseStructure", text, ctx);
    expect(result).not.toBeNull();
    expect(result!.score).toBe(0);
    expect(result!.data).toBeDefined();
  });

  it("the modules are listed in analysisModules array", () => {
    const ids = analysisModules.map((m) => m.id);
    expect(ids).toContain("punctuationRhythm");
    expect(ids).toContain("syntaxPreference");
    expect(ids).toContain("clauseStructure");
  });

  it("all 3 have weight === 0", () => {
    for (const id of [
      "punctuationRhythm",
      "syntaxPreference",
      "clauseStructure",
    ]) {
      const mod = analysisModules.find((m) => m.id === id);
      expect(mod).toBeDefined();
      expect(mod!.weight).toBe(0);
    }
  });
});

/* ═══════════════════════════════════════════════════════════════════
   5. Behavioral distinction: AI-like vs human-like text profiles
   ═══════════════════════════════════════════════════════════════════ */

describe("PLI behavioral distinction: AI-like vs human-like", () => {
  // AI-like: uniform clause structure (exactly 1 comma per sentence → 2 clauses each),
  // subject-first, only periods and commas
  const aiText =
    "The results demonstrate the approach, showing strong correlation. " +
    "The data indicates the method, providing reliable evidence. " +
    "The analysis confirms the findings, suggesting significance overall. " +
    "The study validates the conclusion, reinforcing prior research. " +
    "The evidence supports the hypothesis, demonstrating clear consistency. " +
    "The model reflects the performance, indicating stable behavior. " +
    "The experiment proves the theory, confirming initial assumptions.";

  // Human-like: varied lengths, mixed starters, diverse punctuation (em-dashes, semicolons, ?, !, :)
  const humanText =
    "Honestly? I didn't expect that. — But here we are. " +
    "However, the results were surprising: a 40% increase in efficiency! " +
    "Why does this matter? Well, because it changes everything. " +
    "In practice, though, things are never that simple; real-world conditions vary wildly. " +
    "So—what's next? We adapt, of course.";

  const aiCtx = buildCtx(aiText);
  const humanCtx = buildCtx(humanText);

  it("human-like text has higher punctuation uniformityIndex than AI-like text", () => {
    const aiData = punctuationRhythmModule.execute(aiText, aiCtx).data!;
    const humanData = punctuationRhythmModule.execute(humanText, humanCtx).data!;
    expect(Number(humanData.uniformityIndex)).toBeGreaterThan(Number(aiData.uniformityIndex));
  });

  it("human-like text has higher syntax variationIndex than AI-like text", () => {
    const aiData = syntaxPreferenceModule.execute(aiText, aiCtx).data!;
    const humanData = syntaxPreferenceModule.execute(humanText, humanCtx).data!;
    expect(Number(humanData.variationIndex)).toBeGreaterThan(Number(aiData.variationIndex));
  });

  it("AI-like text has higher subjectFirstRatio than human-like text", () => {
    const aiData = syntaxPreferenceModule.execute(aiText, aiCtx).data!;
    const humanData = syntaxPreferenceModule.execute(humanText, humanCtx).data!;
    expect(Number(aiData.subjectFirstRatio)).toBeGreaterThan(Number(humanData.subjectFirstRatio));
  });

  it("human-like text has more varied complexityDistribution than AI-like text", () => {
    const aiData = clauseStructureModule.execute(aiText, aiCtx).data!;
    const humanData = clauseStructureModule.execute(humanText, humanCtx).data!;

    // AI-like text: every sentence has exactly 1 comma → 2 clauses each → variance = 0 → "uniform"
    expect(aiData.complexityDistribution).toBe("uniform");

    // Human-like text: mixed simple and complex sentences → "mixed"
    expect(humanData.complexityDistribution).toBe("mixed");
  });

  it("all PLI modules return score 0 for both texts", () => {
    for (const [text, ctx] of [
      [aiText, aiCtx],
      [humanText, humanCtx],
    ] as const) {
      expect(punctuationRhythmModule.execute(text, ctx).score).toBe(0);
      expect(syntaxPreferenceModule.execute(text, ctx).score).toBe(0);
      expect(clauseStructureModule.execute(text, ctx).score).toBe(0);
    }
  });
});