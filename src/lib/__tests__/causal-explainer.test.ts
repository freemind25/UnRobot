import { describe, it, expect } from "vitest";
import {
  computeScoreContext,
  generateCausalExplanation,
  generatePersonalizedRecommendation,
  enhanceExplanation,
} from "../causalExplainer";
import type { AnalysisDetail } from "../textAnalysis";
import type { WriterProfile } from "../writerProfile";

// ── Fixtures ────────────────────────────────────────────────────────

const SAMPLE_DETAIL: AnalysisDetail = {
  metricId: "burstiness",
  category: "Variation des phrases",
  issue: "Régularité anormale des longueurs de phrases",
  severity: "high",
  confidence: 85,
  impact: "high",
  explanation: "Le score de Variation des phrases est de 78.0...",
  recommendation: "Réduisez le score de Variation des phrases en diversifiant votre écriture.",
  expectedGain: "-9 pts",
};

const SAMPLE_PROFILE: WriterProfile = {
  name: "Test Writer",
  createdAt: "2025-01-01T00:00:00Z",
  language: "fr",
  metrics: {
    avgSentenceLength: 18.5,
    sentenceLengthStdDev: 8.2,
    lexicalDiversity: 0.62,
    contractionRate: 0.15,
    commaRate: 1.2,
    exclamationRate: 0.08,
    questionRate: 0.05,
    firstPersonRate: 0.35,
  },
  punctuationRhythm: {
    periods: 12, commas: 8, semicolons: 1, colons: 2,
    questionMarks: 3, exclamationMarks: 4, emDashes: 0.5,
  },
  syntaxPreference: {
    subjectFirst: 0.55, adverbFirst: 0.15, conjunctionFirst: 0.1,
    prepositionFirst: 0.1, otherStart: 0.1,
  },
  clauseStructure: {
    avgClausesPerSentence: 1.8, complexClauseRatio: 0.2,
  },
  signaturePhrases: ["en fait", "du coup"],
  favoriteTransitions: ["en fait", "du coup", "par contre"],
};

const ALL_SCORES: Record<string, number> = {
  burstiness: 78, vocabulary: 55, transition: 65, perfection: 88,
  voice: 10, perplexity: 52, depth: 62, structure: 65,
  semanticRepetition: 58, personalization: 68, paraphrase: 50,
  style: 55, paragraphBalance: 70, entropy: 48, compressionRatio: 52,
  zipf: 46, passiveVoice: 48, forensics: 60, pattern: 15,
};

// ── computeScoreContext ─────────────────────────────────────────────

describe("computeScoreContext", () => {
  it("returns a valid ScoreContext for a known metric", () => {
    const ctx = computeScoreContext("burstiness", 80);
    expect(ctx.percentileAI).toBeGreaterThanOrEqual(0);
    expect(ctx.percentileAI).toBeLessThanOrEqual(100);
    expect(ctx.percentileHuman).toBeGreaterThanOrEqual(0);
    expect(ctx.percentileHuman).toBeLessThanOrEqual(100);
    expect(ctx.distributionLabel).toBeTruthy();
  });

  it("labels high AI-score metrics as 'typique IA'", () => {
    const ctx = computeScoreContext("burstiness", 80);
    expect(ctx.distributionLabel).toBe("typique IA");
  });

  it("labels low-score metrics as 'typique humain'", () => {
    const ctx = computeScoreContext("burstiness", 10);
    expect(ctx.distributionLabel).toBe("typique humain");
  });

  it("labels intermediate scores as 'intermédiaire'", () => {
    const ctx = computeScoreContext("burstiness", 40);
    expect(ctx.distributionLabel).toBe("intermédiaire");
  });

  it("handles score=0 (edge case)", () => {
    const ctx = computeScoreContext("burstiness", 0);
    expect(ctx.percentileAI).toBe(0);
    expect(ctx.percentileHuman).toBe(0);
  });

  it("handles score=100 (edge case)", () => {
    const ctx = computeScoreContext("burstiness", 100);
    expect(ctx.percentileAI).toBe(100);
    expect(ctx.percentileHuman).toBe(100);
  });

  it("handles unknown metric with fallback distribution", () => {
    const ctx = computeScoreContext("unknownMetricXYZ", 50);
    expect(ctx.percentileAI).toBeGreaterThanOrEqual(0);
    expect(ctx.percentileAI).toBeLessThanOrEqual(100);
    expect(ctx.percentileHuman).toBeGreaterThanOrEqual(0);
    expect(ctx.percentileHuman).toBeLessThanOrEqual(100);
  });

  it("percentiles are consistent: higher score → higher AI percentile", () => {
    const low = computeScoreContext("perfection", 40);
    const high = computeScoreContext("perfection", 90);
    expect(high.percentileAI).toBeGreaterThan(low.percentileAI);
  });
});

// ── generateCausalExplanation ──────────────────────────────────────

describe("generateCausalExplanation", () => {
  it("contains the metric label", () => {
    const explanation = generateCausalExplanation("burstiness", 78, ALL_SCORES, "ai");
    expect(explanation).toContain("Variation des phrases");
  });

  it("contains the score value", () => {
    const explanation = generateCausalExplanation("burstiness", 78, ALL_SCORES, "ai");
    expect(explanation).toContain("78.0");
  });

  it("contains a distribution comparison (percentile IA)", () => {
    const explanation = generateCausalExplanation("burstiness", 78, ALL_SCORES, "ai");
    expect(explanation).toContain("percentile de la distribution IA");
  });

  it("contains a distribution comparison (percentile humaine)", () => {
    const explanation = generateCausalExplanation("burstiness", 78, ALL_SCORES, "ai");
    expect(explanation).toContain("percentile de la distribution humaine");
  });

  it("cross-references correlated metrics when their scores are high", () => {
    const explanation = generateCausalExplanation("burstiness", 78, ALL_SCORES, "ai");
    // burstiness + transition are causally linked, both high
    expect(explanation).toContain("Transitions mécaniques");
  });

  it("does not cross-reference when partner score is below threshold", () => {
    const lowScores = { ...ALL_SCORES, transition: 10 };
    const explanation = generateCausalExplanation("burstiness", 78, lowScores, "ai");
    // transition is below partnerMinScore=40, should not be referenced
    expect(explanation).not.toContain("Transitions mécaniques");
  });

  it("includes classification conclusion for 'ai'", () => {
    const explanation = generateCausalExplanation("burstiness", 78, ALL_SCORES, "ai");
    expect(explanation).toContain("classification IA");
  });

  it("includes classification conclusion for 'human'", () => {
    const explanation = generateCausalExplanation("burstiness", 10, ALL_SCORES, "human");
    expect(explanation).toContain("texte humain");
  });

  it("includes classification conclusion for 'indeterminate'", () => {
    const explanation = generateCausalExplanation("burstiness", 40, ALL_SCORES, "indeterminate");
    expect(explanation).toContain("indéterminée");
  });

  it("handles unknown metric gracefully", () => {
    const explanation = generateCausalExplanation("unknownMetric", 50, ALL_SCORES, "ai");
    expect(explanation).toBeTruthy();
    expect(explanation.length).toBeGreaterThan(20);
  });
});

// ── generatePersonalizedRecommendation ─────────────────────────────

describe("generatePersonalizedRecommendation", () => {
  it("returns generic recommendation when no profile is provided", () => {
    const rec = generatePersonalizedRecommendation(SAMPLE_DETAIL);
    expect(rec).toBe(SAMPLE_DETAIL.recommendation);
  });

  it("returns generic recommendation when profile is undefined", () => {
    const rec = generatePersonalizedRecommendation(SAMPLE_DETAIL, undefined);
    expect(rec).toBe(SAMPLE_DETAIL.recommendation);
  });

  it("adapts voice recommendation with first-person profile data", () => {
    const voiceDetail: AnalysisDetail = { ...SAMPLE_DETAIL, metricId: "voice", category: "Voix" };
    const rec = generatePersonalizedRecommendation(voiceDetail, SAMPLE_PROFILE);
    expect(rec).toContain("1re personne");
    expect(rec).toContain("35%");
  });

  it("adapts burstiness recommendation with sentence variation data", () => {
    const burstDetail: AnalysisDetail = { ...SAMPLE_DETAIL, metricId: "burstiness" };
    const rec = generatePersonalizedRecommendation(burstDetail, SAMPLE_PROFILE);
    expect(rec).toContain("8.2");
  });

  it("adapts transition recommendation with favorite transitions", () => {
    const transDetail: AnalysisDetail = { ...SAMPLE_DETAIL, metricId: "transition" };
    const rec = generatePersonalizedRecommendation(transDetail, SAMPLE_PROFILE);
    expect(rec).toContain("en fait");
  });

  it("adapts vocabulary recommendation with lexical diversity", () => {
    const vocabDetail: AnalysisDetail = { ...SAMPLE_DETAIL, metricId: "vocabulary" };
    const rec = generatePersonalizedRecommendation(vocabDetail, SAMPLE_PROFILE);
    expect(rec).toContain("62%");
  });

  it("adapts perfection recommendation with exclamation rate", () => {
    const perfDetail: AnalysisDetail = { ...SAMPLE_DETAIL, metricId: "perfection" };
    const rec = generatePersonalizedRecommendation(perfDetail, SAMPLE_PROFILE);
    expect(rec).toContain("exclamation");
  });

  it("falls back to generic for metric without specific adaptation", () => {
    const otherDetail: AnalysisDetail = { ...SAMPLE_DETAIL, metricId: "entropy" };
    const rec = generatePersonalizedRecommendation(otherDetail, SAMPLE_PROFILE);
    expect(rec).toContain("adapté à votre profil rédacteur");
  });
});

// ── enhanceExplanation ─────────────────────────────────────────────

describe("enhanceExplanation", () => {
  it("preserves all original fields", () => {
    const enriched = enhanceExplanation(SAMPLE_DETAIL, ALL_SCORES, "ai");
    expect(enriched.metricId).toBe("burstiness");
    expect(enriched.category).toBe("Variation des phrases");
    expect(enriched.issue).toBe("Régularité anormale des longueurs de phrases");
    expect(enriched.severity).toBe("high");
    expect(enriched.confidence).toBe(85);
    expect(enriched.impact).toBe("high");
    expect(enriched.explanation).toBe(SAMPLE_DETAIL.explanation);
    expect(enriched.expectedGain).toBe("-9 pts");
  });

  it("adds causalExplanation field", () => {
    const enriched = enhanceExplanation(SAMPLE_DETAIL, ALL_SCORES, "ai");
    expect(enriched.causalExplanation).toBeDefined();
    expect(enriched.causalExplanation!.length).toBeGreaterThan(30);
  });

  it("adds scoreContext field", () => {
    const enriched = enhanceExplanation(SAMPLE_DETAIL, ALL_SCORES, "ai");
    expect(enriched.scoreContext).toBeDefined();
    expect(enriched.scoreContext!.percentileAI).toBeGreaterThanOrEqual(0);
    expect(enriched.scoreContext!.percentileHuman).toBeGreaterThanOrEqual(0);
    expect(enriched.scoreContext!.distributionLabel).toBeTruthy();
  });

  it("overrides recommendation with personalized version when profile is provided", () => {
    const enriched = enhanceExplanation(SAMPLE_DETAIL, ALL_SCORES, "ai", SAMPLE_PROFILE);
    expect(enriched.recommendation).not.toBe(SAMPLE_DETAIL.recommendation);
  });

  it("keeps recommendation unchanged when no profile is provided", () => {
    const enriched = enhanceExplanation(SAMPLE_DETAIL, ALL_SCORES, "ai");
    // Without profile, it falls back to the generic recommendation
    expect(enriched.recommendation).toBe(SAMPLE_DETAIL.recommendation);
  });

  it("handles detail with no metricId", () => {
    const noMetricDetail: AnalysisDetail = {
      ...SAMPLE_DETAIL,
      metricId: undefined,
    };
    const enriched = enhanceExplanation(noMetricDetail, ALL_SCORES, "ai");
    expect(enriched.causalExplanation).toBeDefined();
    expect(enriched.scoreContext).toBeDefined();
  });
});

// ── Integration with AnalysisDetail type ───────────────────────────

describe("Type compatibility", () => {
  it("enriched detail satisfies AnalysisDetail type", () => {
    const enriched: AnalysisDetail = enhanceExplanation(SAMPLE_DETAIL, ALL_SCORES, "ai");
    expect(enriched).toBeTruthy();
  });

  it("original detail without causal fields still satisfies AnalysisDetail", () => {
    const original: AnalysisDetail = SAMPLE_DETAIL;
    expect(original.causalExplanation).toBeUndefined();
    expect(original.scoreContext).toBeUndefined();
    // Should not throw
    expect(original.category).toBe("Variation des phrases");
  });
});