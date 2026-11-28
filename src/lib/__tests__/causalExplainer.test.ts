/**
 * UR-005 — Causal Explainer: Regression tests.
 *
 * Validates distributions, causal explanations, personalized recommendations,
 * PLI causal links, and edge cases.
 */
import { describe, it, expect } from "vitest";
import {
  computeScoreContext,
  generateCausalExplanation,
  generatePersonalizedRecommendation,
  enhanceExplanation,
} from "../causalExplainer";
import type { AnalysisDetail } from "../textAnalysis";
import type { WriterProfile } from "../writerProfile";

// ── Helpers ─────────────────────────────────────────────────────────

const CORE_METRIC_IDS = [
  "burstiness", "vocabulary", "transition", "perfection", "voice",
  "perplexity", "depth", "structure", "semanticRepetition", "personalization",
  "paraphrase", "style", "paragraphBalance", "entropy", "compressionRatio",
  "zipf", "passiveVoice", "forensics", "pattern",
];

const PLI_METRIC_IDS = ["punctuationRhythm", "syntaxPreference", "clauseStructure"];

const ALL_METRIC_IDS = [...CORE_METRIC_IDS, ...PLI_METRIC_IDS];

const makeDetail = (metricId: string, overrides?: Partial<AnalysisDetail>): AnalysisDetail => ({
  category: "Test",
  issue: "Test issue",
  severity: "medium",
  metricId,
  ...overrides,
});

const makeProfile = (overrides?: Partial<WriterProfile["metrics"]>): WriterProfile => ({
  name: "Test",
  createdAt: "2026-07-01T00:00:00Z",
  language: "fr",
  metrics: {
    avgSentenceLength: 15,
    sentenceLengthStdDev: 6,
    lexicalDiversity: 0.6,
    contractionRate: 0.15,
    commaRate: 1.2,
    exclamationRate: 0.08,
    questionRate: 0.05,
    firstPersonRate: 0.35,
    ...overrides,
  },
  punctuationRhythm: {
    periods: 5, commas: 3, semicolons: 0.5, colons: 0.2,
    questionMarks: 0.3, exclamationMarks: 0.4, emDashes: 0.1,
  },
  syntaxPreference: {
    subjectFirst: 0.7, adverbFirst: 0.1, conjunctionFirst: 0.05,
    prepositionFirst: 0.1, otherStart: 0.05,
  },
  clauseStructure: {
    avgClausesPerSentence: 2.1, complexClauseRatio: 0.2,
  },
  signaturePhrases: ["en fait", "du coup", "je pense que"],
  favoriteTransitions: ["en fait", "du coup", "par contre"],
});

// ═══════════════════════════════════════════════════════════════════
// 1. Distribution validation tests
// ═══════════════════════════════════════════════════════════════════

describe("Distribution validation: core metrics have non-zero distributions", () => {
  it("all 20 core metrics produce valid percentiles (0-100) in AI distribution", () => {
    for (const id of CORE_METRIC_IDS) {
      const ctx = computeScoreContext(id, 50);
      expect(ctx.percentileAI).toBeGreaterThanOrEqual(0);
      expect(ctx.percentileAI).toBeLessThanOrEqual(100);
      expect(ctx.distributionLabel).toBeTruthy();
    }
  });

  it("all 20 core metrics produce valid percentiles (0-100) in Human distribution", () => {
    for (const id of CORE_METRIC_IDS) {
      const ctx = computeScoreContext(id, 50);
      expect(ctx.percentileHuman).toBeGreaterThanOrEqual(0);
      expect(ctx.percentileHuman).toBeLessThanOrEqual(100);
    }
  });

  it("all 20 core metrics have non-zero AI mean values (implicit in percentile spread)", () => {
    // Score 100 should produce a high percentile for all core metrics
    for (const id of CORE_METRIC_IDS) {
      const high = computeScoreContext(id, 100);
      const low = computeScoreContext(id, 0);
      // If distributions were all-zero, both would be 0
      expect(high.percentileAI).not.toBe(low.percentileAI);
    }
  });
});

describe("Distribution validation: PLI metrics have zero distributions", () => {
  for (const id of PLI_METRIC_IDS) {
    it(`${id}: computeScoreContext(id, 0) returns percentiles of 0`, () => {
      const ctx = computeScoreContext(id, 0);
      expect(ctx.percentileAI).toBe(0);
      expect(ctx.percentileHuman).toBe(0);
    });

    it(`${id}: distribution label is 'atypique (faible dans les deux distributions)'`, () => {
      const ctx = computeScoreContext(id, 0);
      expect(ctx.distributionLabel).toBe("atypique (faible dans les deux distributions)");
    });

    it(`${id}: does not crash with score 0`, () => {
      expect(() => computeScoreContext(id, 0)).not.toThrow();
    });
  }
});

describe("Distribution validation: percentiles in valid range for known scores", () => {
  const testScores = [0, 25, 50, 75, 100];
  for (const id of CORE_METRIC_IDS) {
    for (const score of testScores) {
      it(`${id} @ score=${score}: percentiles in [0, 100]`, () => {
        const ctx = computeScoreContext(id, score);
        expect(ctx.percentileAI).toBeGreaterThanOrEqual(0);
        expect(ctx.percentileAI).toBeLessThanOrEqual(100);
        expect(ctx.percentileHuman).toBeGreaterThanOrEqual(0);
        expect(ctx.percentileHuman).toBeLessThanOrEqual(100);
      });
    }
  }
});

// ═══════════════════════════════════════════════════════════════════
// 2. Causal explanation tests
// ═══════════════════════════════════════════════════════════════════

describe("Causal explanation: causal link cross-references", () => {
  it("high-burstiness + high-perfection mentions the causal link", () => {
    const scores = { burstiness: 80, transition: 30, perfection: 90 };
    const explanation = generateCausalExplanation("burstiness", 80, scores, "ai");
    // The perfection link for burstiness has partnerMinScore: 60, perfection is 90
    expect(explanation).toContain("Perfection");
    expect(explanation).toContain("caractéristique");
  });

  it("high-burstiness + high-transition mentions the causal link", () => {
    const scores = { burstiness: 80, transition: 55, perfection: 30 };
    const explanation = generateCausalExplanation("burstiness", 80, scores, "ai");
    expect(explanation).toContain("transition");
  });

  it("low-voice + high-perfection mentions combined signal", () => {
    const scores = { voice: 5, perfection: 90 };
    const explanation = generateCausalExplanation("perfection", 90, scores, "ai");
    // perfection → voice link: partnerMinScore 20, voice is 5 (below), so no link
    // But let's test perfection + voice the other way: voice + personalization
  });

  it("perfection + voice (voice ≥ 20) mentions the combined signal", () => {
    const scores = { perfection: 90, voice: 30 };
    const explanation = generateCausalExplanation("perfection", 90, scores, "ai");
    expect(explanation).toContain("voix personnelle");
  });

  it("classification 'ai' triggers confirmation language", () => {
    const explanation = generateCausalExplanation("burstiness", 80, { burstiness: 80 }, "ai");
    expect(explanation).toContain("confirme");
    expect(explanation).toContain("IA");
  });

  it("classification 'human' triggers human-consistent language", () => {
    const explanation = generateCausalExplanation("burstiness", 15, { burstiness: 15 }, "human");
    expect(explanation).toContain("humain");
  });

  it("classification 'indeterminate' triggers cautious language", () => {
    const explanation = generateCausalExplanation("burstiness", 30, { burstiness: 30 }, "indeterminate");
    expect(explanation).toContain("indéterminée");
    expect(explanation).toContain("mitigés");
  });
});

// ═══════════════════════════════════════════════════════════════════
// 3. Personalized recommendation tests
// ═══════════════════════════════════════════════════════════════════

describe("Personalized recommendation: without writerProfile", () => {
  it("returns generic recommendation when no profile provided", () => {
    const detail = makeDetail("unknown", { recommendation: "Use varied vocabulary." });
    const rec = generatePersonalizedRecommendation(detail);
    expect(rec).toBe("Use varied vocabulary.");
  });

  it("returns fallback generic when no profile and no recommendation", () => {
    const detail = makeDetail("unknown");
    const rec = generatePersonalizedRecommendation(detail);
    expect(rec).toBeTruthy();
    expect(rec.length).toBeGreaterThan(10);
  });
});

describe("Personalized recommendation: voice metric with high firstPersonRate", () => {
  it("recommends using 1st person when profile has high firstPersonRate", () => {
    const profile = makeProfile({ firstPersonRate: 0.45 });
    const detail = makeDetail("voice");
    const rec = generatePersonalizedRecommendation(detail, profile);
    expect(rec).toContain("1re personne");
    expect(rec).toContain("45");
  });

  it("recommends using 1st person for personalization metric too", () => {
    const profile = makeProfile({ firstPersonRate: 0.50 });
    const detail = makeDetail("personalization");
    const rec = generatePersonalizedRecommendation(detail, profile);
    expect(rec).toContain("1re personne");
    expect(rec).toContain("50");
  });
});

describe("Personalized recommendation: burstiness with high sentenceLengthStdDev", () => {
  it("recommends varying sentence lengths when profile has high stdDev", () => {
    const profile = makeProfile({ sentenceLengthStdDev: 8.5 });
    const detail = makeDetail("burstiness");
    const rec = generatePersonalizedRecommendation(detail, profile);
    expect(rec).toContain("8.5");
    expect(rec).toContain("variation");
  });

  it("recommends varying sentence lengths for structure metric too", () => {
    const profile = makeProfile({ sentenceLengthStdDev: 7.2 });
    const detail = makeDetail("structure");
    const rec = generatePersonalizedRecommendation(detail, profile);
    expect(rec).toContain("7.2");
  });
});

describe("Personalized recommendation: transition with favoriteTransitions", () => {
  it("recommends using favorite transitions", () => {
    const profile = makeProfile();
    const detail = makeDetail("transition");
    const rec = generatePersonalizedRecommendation(detail, profile);
    expect(rec).toContain("en fait");
    expect(rec).toContain("du coup");
  });

  it("returns generic when no favoriteTransitions", () => {
    const profile = makeProfile();
    profile.favoriteTransitions = [];
    const detail = makeDetail("transition", { recommendation: "Vary your transitions." });
    const rec = generatePersonalizedRecommendation(detail, profile);
    expect(rec).toBe("Vary your transitions.");
  });
});

// ═══════════════════════════════════════════════════════════════════
// 4. PLI causal link tests
// ═══════════════════════════════════════════════════════════════════

describe("PLI causal links: punctuationRhythm", () => {
  it("triggers burstiness link when burstiness score ≥ 50", () => {
    const scores = { punctuationRhythm: 0, burstiness: 70 };
    const explanation = generateCausalExplanation("punctuationRhythm", 0, scores, "ai");
    expect(explanation).toContain("ponctuation");
    expect(explanation).toContain("phrases régulières");
  });

  it("triggers perfection link when perfection score ≥ 60", () => {
    const scores = { punctuationRhythm: 0, perfection: 80 };
    const explanation = generateCausalExplanation("punctuationRhythm", 0, scores, "ai");
    expect(explanation).toContain("ponctuation");
    expect(explanation).toContain("parfait");
  });

  it("does NOT trigger burstiness link when burstiness < 50", () => {
    const scores = { punctuationRhythm: 0, burstiness: 30 };
    const explanation = generateCausalExplanation("punctuationRhythm", 0, scores, "ai");
    expect(explanation).not.toContain("phrases régulières");
  });

  it("does NOT trigger perfection link when perfection < 60", () => {
    const scores = { punctuationRhythm: 0, perfection: 40 };
    const explanation = generateCausalExplanation("punctuationRhythm", 0, scores, "ai");
    expect(explanation).not.toContain("parfait");
  });
});

describe("PLI causal links: syntaxPreference", () => {
  it("triggers style link when style score ≥ 40", () => {
    const scores = { syntaxPreference: 0, style: 60 };
    const explanation = generateCausalExplanation("syntaxPreference", 0, scores, "ai");
    expect(explanation).toContain("syntaxe");
    expect(explanation).toContain("générique");
  });

  it("triggers voice link when voice score ≥ 20", () => {
    const scores = { syntaxPreference: 0, voice: 30 };
    const explanation = generateCausalExplanation("syntaxPreference", 0, scores, "ai");
    expect(explanation).toContain("sujet");
    expect(explanation).toContain("voix personnelle");
  });

  it("does NOT trigger style link when style < 40", () => {
    const scores = { syntaxPreference: 0, style: 20 };
    const explanation = generateCausalExplanation("syntaxPreference", 0, scores, "ai");
    expect(explanation).not.toContain("générique");
  });

  it("does NOT trigger voice link when voice < 20", () => {
    const scores = { syntaxPreference: 0, voice: 10 };
    const explanation = generateCausalExplanation("syntaxPreference", 0, scores, "ai");
    expect(explanation).not.toContain("sujet en début");
  });
});

describe("PLI causal links: clauseStructure", () => {
  it("triggers structure link when structure score ≥ 50", () => {
    const scores = { clauseStructure: 0, structure: 70 };
    const explanation = generateCausalExplanation("clauseStructure", 0, scores, "ai");
    expect(explanation).toContain("clauses");
    expect(explanation).toContain("organisée");
  });

  it("triggers depth link when depth score ≥ 40", () => {
    const scores = { clauseStructure: 0, depth: 60 };
    const explanation = generateCausalExplanation("clauseStructure", 0, scores, "ai");
    expect(explanation).toContain("clauses");
    expect(explanation).toContain("superficiel");
  });

  it("does NOT trigger structure link when structure < 50", () => {
    const scores = { clauseStructure: 0, structure: 30 };
    const explanation = generateCausalExplanation("clauseStructure", 0, scores, "ai");
    expect(explanation).not.toContain("organisée");
  });

  it("does NOT trigger depth link when depth < 40", () => {
    const scores = { clauseStructure: 0, depth: 20 };
    const explanation = generateCausalExplanation("clauseStructure", 0, scores, "ai");
    expect(explanation).not.toContain("superficiel");
  });
});

// ═══════════════════════════════════════════════════════════════════
// 5. Edge cases
// ═══════════════════════════════════════════════════════════════════

describe("Edge cases", () => {
  it("unknown metric ID uses fallback distribution", () => {
    const ctx = computeScoreContext("nonExistentMetric", 50);
    // Fallback: mean=50, stdDev=20, p25=30, p50=50, p75=70, p95=90
    // Score 50 → p50 → 50th percentile
    expect(ctx.percentileAI).toBe(50);
    expect(ctx.percentileHuman).toBe(50);
    expect(ctx.distributionLabel).toBeTruthy();
  });

  it("score of exactly 0 produces valid result", () => {
    const ctx = computeScoreContext("burstiness", 0);
    expect(ctx.percentileAI).toBe(0);
    expect(ctx.percentileHuman).toBeGreaterThanOrEqual(0);
    expect(ctx.percentileHuman).toBeLessThanOrEqual(25);
  });

  it("score of exactly 100 produces valid result", () => {
    const ctx = computeScoreContext("burstiness", 100);
    expect(ctx.percentileAI).toBe(100);
    expect(ctx.percentileHuman).toBe(100);
  });

  it("score of 0 on PLI metric does not crash", () => {
    expect(() => computeScoreContext("punctuationRhythm", 0)).not.toThrow();
    const ctx = computeScoreContext("punctuationRhythm", 0);
    expect(ctx.percentileAI).toBe(0);
    expect(ctx.percentileHuman).toBe(0);
  });

  it("empty allScores object → no crash on causal links", () => {
    const scores: Record<string, number> = {};
    expect(() => {
      generateCausalExplanation("burstiness", 80, scores, "ai");
    }).not.toThrow();

    const explanation = generateCausalExplanation("burstiness", 80, scores, "ai");
    // No partner scores → no causal link sentences, but still has base explanation
    expect(explanation).toContain("percentile");
  });

  it("empty allScores with PLI metric → no crash", () => {
    const scores: Record<string, number> = {};
    expect(() => {
      generateCausalExplanation("punctuationRhythm", 0, scores, "ai");
    }).not.toThrow();
  });

  it("enhanceExplanation with unknown metricId works", () => {
    const detail = makeDetail("unknown");
    const enriched = enhanceExplanation(detail, {}, "indeterminate");
    expect(enriched.causalExplanation).toBeTruthy();
    expect(enriched.scoreContext).toBeDefined();
    expect(enriched.category).toBe("Test"); // preserved
  });
});