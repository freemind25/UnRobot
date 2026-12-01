import { describe, it, expect } from "vitest";
import { analyzeFunctionWords } from "../FunctionWordAnalyzer";
import type { FunctionWordResult } from "../FunctionWordAnalyzer";

describe("FunctionWordAnalyzer", () => {
  it("returns zeros for empty word list", () => {
    const r = analyzeFunctionWords([]);
    expect(r.articleDensity).toBe(0);
    expect(r.pronounDensity).toBe(0);
    expect(r.prepositionDensity).toBe(0);
    expect(r.conjunctionDensity).toBe(0);
    expect(r.adverbDensity).toBe(0);
    expect(r.functionWordRatio).toBe(0);
    expect(r.counts).toEqual({
      articles: 0, pronouns: 0, prepositions: 0, conjunctions: 0, adverbs: 0, totalFunction: 0,
    });
  });

  it("returns zeros for null-ish? handles single unknown word", () => {
    const r = analyzeFunctionWords(["xyzzy"]);
    expect(r.counts.totalFunction).toBe(0);
    expect(r.functionWordRatio).toBe(0);
    expect(r.articleDensity).toBe(0);
  });

  it("counts French articles", () => {
    const r = analyzeFunctionWords(["le", "la", "les"]);
    expect(r.counts.articles).toBe(3);
    expect(r.articleDensity).toBe(1);
    expect(r.functionWordRatio).toBe(1);
  });

  it("counts English articles", () => {
    const r = analyzeFunctionWords(["the", "a", "an"]);
    expect(r.counts.articles).toBe(3);
  });

  it("counts prepositions", () => {
    const r = analyzeFunctionWords(["de", "dans", "pour", "of", "in"]);
    // 'de' is classified as article first (else-if priority)
    expect(r.counts.prepositions).toBe(4);
    expect(r.prepositionDensity).toBeCloseTo(4 / 5);
  });

  it("counts pronouns", () => {
    const r = analyzeFunctionWords(["je", "tu", "il", "i", "you", "he"]);
    expect(r.counts.pronouns).toBe(6);
    expect(r.pronounDensity).toBe(1);
  });

  it("counts conjunctions", () => {
    const r = analyzeFunctionWords(["et", "ou", "mais", "and", "but", "or"]);
    expect(r.counts.conjunctions).toBe(6);
    expect(r.conjunctionDensity).toBe(1);
  });

  it("counts adverbs", () => {
    const r = analyzeFunctionWords(["très", "bien", "very", "really"]);
    // 'bien' is classified as conjunction first (else-if priority)
    expect(r.counts.adverbs).toBe(3);
    expect(r.adverbDensity).toBeCloseTo(3 / 4);
  });

  it("mixed text yields partial densities", () => {
    const words = ["le", "chat", "est", "sur", "le", "tapis"];
    // 'est' not in any set, 'chat'/'tapis' not
    const r = analyzeFunctionWords(words);
    expect(r.counts.articles).toBe(2);
    expect(r.counts.prepositions).toBe(1);
    expect(r.counts.totalFunction).toBe(3);
    expect(r.functionWordRatio).toBeCloseTo(3 / 6);
    expect(r.articleDensity).toBeCloseTo(2 / 6);
  });

  it("classification priority: article before preposition (de is both)", () => {
    // 'de' is in both articles and prepositions; else-if means article wins
    const r = analyzeFunctionWords(["de"]);
    expect(r.counts.articles).toBe(1);
    expect(r.counts.prepositions).toBe(0);
  });

  it("handles contractions with apostrophe variants", () => {
    // l' and d' are articles
    const r1 = analyzeFunctionWords(["l'"]);
    expect(r1.counts.articles).toBe(1);
    const r2 = analyzeFunctionWords(["d'"]);
    expect(r2.counts.articles).toBe(1);
  });


  it("counts totalFunction and ratio for all categories combined", () => {
    const words = ["le", "de", "je", "et", "très", "foo"];
    const r = analyzeFunctionWords(words);
    expect(r.counts.totalFunction).toBe(5);
    expect(r.functionWordRatio).toBeCloseTo(5 / 6);
  });

  it("densities are ratios over total word count", () => {
    const words = ["le", "chat"];
    const r = analyzeFunctionWords(words);
    expect(r.articleDensity).toBeCloseTo(1 / 2);
    expect(r.pronounDensity).toBe(0);
  });

  it("case-sensitive: uppercase not matched (words expected lowercase)", () => {
    const r = analyzeFunctionWords(["Le", "THE"]);
    expect(r.counts.articles).toBe(0);
  });

  it("returns a FunctionWordResult-shaped object", () => {
    const r: FunctionWordResult = analyzeFunctionWords(["a"]);
    expect(r).toHaveProperty("counts");
    expect(r.counts).toHaveProperty("totalFunction");
  });
});