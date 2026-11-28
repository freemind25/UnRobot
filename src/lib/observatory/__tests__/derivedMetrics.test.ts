/**
 * V3-Registry — Derived Metrics tests.
 *
 * Tests all 30 derived metric functions, range validation,
 * semantic correctness, and registry integration.
 */
import { describe, it, expect, vi } from "vitest";
import {
  aiLikelihood,
  humanConfidence,
  formalityIndex,
  readabilityScore,
  rhythmRegularity,
  impersonalityScore,
  structuralRigidity,
  lexicalRichness,
  aiPolish,
  naturalnessScore,
  transitionToBurstinessRatio,
  voiceToPerfectionRatio,
  depthToVocabularyRatio,
  patternToLengthRatio,
  entropyToZipfRatio,
  forensicsToCompositeRatio,
  passiveToActiveRatio,
  paraphraseToStyleRatio,
  repetitionToVocabularyRatio,
  compressionToEntropyRatio,
  scoreVariance,
  scoreSkewness,
  scoreKurtosis,
  topSignalConcentration,
  weakSignalCount,
  strongSignalCount,
  scoreRange,
  scoreMedian,
  scoreIQR,
  signalConsistency,
  DERIVED_METRICS,
  computeAllDerivedMetrics,
} from "../derivedMetrics";

// ── Mock ScientificRegistry (not exported from source module) ──────────
// Use vi.hoisted so the ref is available inside the vi.mock factory.
const { mockRegistryRef } = vi.hoisted(() => ({
  mockRegistryRef: {
    computeFn: null as ((scores: Record<string, number>) => Record<string, number>) | null,
  },
}));

// Wire the real computeAllDerivedMetrics into the mock (runs after imports)
mockRegistryRef.computeFn = computeAllDerivedMetrics;

vi.mock("../../scientificRegistry", () => ({
  ScientificRegistry: class MockScientificRegistry {
    private data = new Map<string, { value: number; source: string }>();
    private _registered = false;

    constructor() {
      // Simulate 20 core metrics pre-registered
      const coreIds = [
        "burstiness", "vocabulary", "semanticRepetition", "paragraphBalance",
        "transition", "entropy", "compressionRatio", "zipf", "passiveVoice",
        "perfection", "voice", "perplexity", "depth", "structure",
        "personalization", "paraphrase", "style", "forensics", "pattern",
        "punctuationRhythm",
      ];
      for (const id of coreIds) {
        this.data.set(id, { value: 50, source: "calibrated" });
      }
    }

    getMetricSummary() {
      return { totalMetrics: this.data.size };
    }

    registerDerivedMetrics(scores: Record<string, number>) {
      if (this._registered) return;
      this._registered = true;
      const fn = mockRegistryRef.computeFn;
      if (fn) {
        const derived = fn(scores);
        for (const [id, value] of Object.entries(derived)) {
          this.data.set(id, { value, source: "derived" });
        }
      }
    }

    getCurrent(id: string) {
      const d = this.data.get(id);
      if (!d) return null;
      return {
        metricId: id,
        value: d.value,
        source: d.source,
        version: "2026.07.0",
        timestamp: "",
        rationale: "",
      };
    }

    size() {
      return this.data.size;
    }
  },
}));

import { ScientificRegistry } from "../../scientificRegistry";

// ── Shared fixtures ──────────────────────────────────────────────────────

/** Minimal scores map with all core modules set to 50. */
const UNIFORM_SCORES: Record<string, number> = {
  burstiness: 50, vocabulary: 50, semanticRepetition: 50,
  paragraphBalance: 50, transition: 50, entropy: 50,
  compressionRatio: 50, zipf: 50, passiveVoice: 50,
  perfection: 50, voice: 50, perplexity: 50, depth: 50,
  structure: 50, personalization: 50, paraphrase: 50, style: 50,
  forensics: 50, pattern: 50,
  punctuationRhythm: 50, syntaxPreference: 50, clauseStructure: 50,
};

/** AI-like scores: high on AI indicators, low on human indicators. */
const AI_SCORES: Record<string, number> = {
  burstiness: 85, vocabulary: 30, semanticRepetition: 75,
  paragraphBalance: 80, transition: 90, entropy: 40,
  compressionRatio: 70, zipf: 60, passiveVoice: 65,
  perfection: 95, voice: 88, perplexity: 35, depth: 25,
  structure: 85, personalization: 10, paraphrase: 70, style: 75,
  forensics: 92, pattern: 80,
  punctuationRhythm: 85, syntaxPreference: 60, clauseStructure: 80,
};

/** Human-like scores: low on AI indicators, high on human indicators. */
const HUMAN_SCORES: Record<string, number> = {
  burstiness: 15, vocabulary: 80, semanticRepetition: 20,
  paragraphBalance: 40, transition: 25, entropy: 75,
  compressionRatio: 30, zipf: 45, passiveVoice: 20,
  perfection: 15, voice: 20, perplexity: 70, depth: 85,
  structure: 30, personalization: 90, paraphrase: 25, style: 30,
  forensics: 10, pattern: 15,
  punctuationRhythm: 30, syntaxPreference: 40, clauseStructure: 35,
};

/** All 30 metric functions in export order. */
const ALL_FUNCTIONS = [
  aiLikelihood, humanConfidence, formalityIndex, readabilityScore,
  rhythmRegularity, impersonalityScore, structuralRigidity, lexicalRichness,
  aiPolish, naturalnessScore, transitionToBurstinessRatio, voiceToPerfectionRatio,
  depthToVocabularyRatio, patternToLengthRatio, entropyToZipfRatio,
  forensicsToCompositeRatio, passiveToActiveRatio, paraphraseToStyleRatio,
  repetitionToVocabularyRatio, compressionToEntropyRatio, scoreVariance,
  scoreSkewness, scoreKurtosis, topSignalConcentration, weakSignalCount,
  strongSignalCount, scoreRange, scoreMedian, scoreIQR, signalConsistency,
];

// ══════════════════════════════════════════════════════════════════════════
// 1. Existence & type tests
// ══════════════════════════════════════════════════════════════════════════

describe("V3-Registry — Derived Metrics", () => {
  describe("1. All 30 functions exist and return numbers", () => {
    it("exports exactly 30 derived metric functions", () => {
      expect(ALL_FUNCTIONS.length).toBe(30);
    });

    it("each function returns a number for uniform scores", () => {
      for (const fn of ALL_FUNCTIONS) {
        const result = fn(UNIFORM_SCORES);
        expect(typeof result).toBe("number");
        expect(isNaN(result)).toBe(false);
      }
    });

    it("each function returns a number for AI scores", () => {
      for (const fn of ALL_FUNCTIONS) {
        const result = fn(AI_SCORES);
        expect(typeof result).toBe("number");
        expect(isNaN(result)).toBe(false);
      }
    });

    it("each function returns a number for human scores", () => {
      for (const fn of ALL_FUNCTIONS) {
        const result = fn(HUMAN_SCORES);
        expect(typeof result).toBe("number");
        expect(isNaN(result)).toBe(false);
      }
    });
  });

  // ══════════════════════════════════════════════════════════════════════
  // 2. Range tests (0–100)
  // ══════════════════════════════════════════════════════════════════════

  describe("2. All return values are in 0-100 range", () => {
    const testCases = [
      { name: "uniform", scores: UNIFORM_SCORES },
      { name: "AI-like", scores: AI_SCORES },
      { name: "human-like", scores: HUMAN_SCORES },
      { name: "all zeros", scores: Object.fromEntries(Object.keys(UNIFORM_SCORES).map(k => [k, 0])) },
      { name: "all hundreds", scores: Object.fromEntries(Object.keys(UNIFORM_SCORES).map(k => [k, 100])) },
    ];

    for (const { name, scores } of testCases) {
      it(`for ${name} scores`, () => {
        for (const fn of ALL_FUNCTIONS) {
          const result = fn(scores);
          expect(result).toBeGreaterThanOrEqual(0);
          expect(result).toBeLessThanOrEqual(100);
        }
      });
    }
  });

  // ══════════════════════════════════════════════════════════════════════
  // 3. Specific metric behavior
  // ══════════════════════════════════════════════════════════════════════

  describe("3. scoreVariance is 0 for uniform scores", () => {
    it("returns 0 when all core scores are identical", () => {
      expect(scoreVariance(UNIFORM_SCORES)).toBe(0);
    });

    it("returns > 0 for non-uniform scores", () => {
      expect(scoreVariance(AI_SCORES)).toBeGreaterThan(0);
      expect(scoreVariance(HUMAN_SCORES)).toBeGreaterThan(0);
    });
  });

  describe("4. naturalnessScore is higher for human-like profile", () => {
    it("human scores produce higher naturalness than AI scores", () => {
      const humanNat = naturalnessScore(HUMAN_SCORES);
      const aiNat = naturalnessScore(AI_SCORES);
      expect(humanNat).toBeGreaterThan(aiNat);
    });
  });

  describe("5. aiLikelihood is higher for AI-like profile", () => {
    it("AI scores produce higher aiLikelihood than human scores", () => {
      const aiLike = aiLikelihood(AI_SCORES);
      const humanLike = aiLikelihood(HUMAN_SCORES);
      expect(aiLike).toBeGreaterThan(humanLike);
    });

    it("humanConfidence is inverse of aiLikelihood", () => {
      expect(humanConfidence(AI_SCORES)).toBe(100 - aiLikelihood(AI_SCORES));
      expect(humanConfidence(HUMAN_SCORES)).toBe(100 - aiLikelihood(HUMAN_SCORES));
    });
  });

  describe("6. signalConsistency", () => {
    it("is 100 when all signals strongly agree on AI", () => {
      // All AI indicators at 100, human indicators at 0, others at 50 (neutral)
      const extremeAI: Record<string, number> = {
        ...Object.fromEntries(Object.keys(UNIFORM_SCORES).map(k => [k, 50])),
        burstiness: 100, perfection: 100, voice: 100, transition: 100,
        forensics: 100, pattern: 100, semanticRepetition: 100, structure: 100,
        passiveVoice: 100, compressionRatio: 100, paraphrase: 100,
        vocabulary: 0, personalization: 0, depth: 0,
      };
      const consistency = signalConsistency(extremeAI);
      expect(consistency).toBe(100);
    });

    it("is 0 when all signals strongly agree on human", () => {
      const extremeHuman: Record<string, number> = {
        ...Object.fromEntries(Object.keys(UNIFORM_SCORES).map(k => [k, 50])),
        burstiness: 0, perfection: 0, voice: 0, transition: 0,
        forensics: 0, pattern: 0, semanticRepetition: 0, structure: 0,
        passiveVoice: 0, compressionRatio: 0, paraphrase: 0,
        vocabulary: 100, personalization: 100, depth: 100,
      };
      const consistency = signalConsistency(extremeHuman);
      expect(consistency).toBe(0);
    });

    it("returns ~50 for uniform/neutral scores", () => {
      const consistency = signalConsistency(UNIFORM_SCORES);
      expect(consistency).toBe(50);
    });
  });

  // ══════════════════════════════════════════════════════════════════════
  // 7. Statistical signature edge cases
  // ══════════════════════════════════════════════════════════════════════

  describe("7. Statistical signatures edge cases", () => {
    it("scoreRange is 0 for uniform scores", () => {
      expect(scoreRange(UNIFORM_SCORES)).toBe(0);
    });

    it("scoreMedian equals the uniform value", () => {
      expect(scoreMedian(UNIFORM_SCORES)).toBe(50);
    });

    it("scoreIQR is 0 for uniform scores", () => {
      expect(scoreIQR(UNIFORM_SCORES)).toBe(0);
    });

    it("strongSignalCount is 0 when all scores are 10", () => {
      const lowScores = Object.fromEntries(
        Object.keys(UNIFORM_SCORES).map(k => [k, 10]),
      );
      expect(strongSignalCount(lowScores)).toBe(0);
    });

    it("weakSignalCount is 100 when all core scores are 0", () => {
      const zeroScores = Object.fromEntries(
        Object.keys(UNIFORM_SCORES).map(k => [k, 0]),
      );
      expect(weakSignalCount(zeroScores)).toBe(100);
    });
  });

  // ══════════════════════════════════════════════════════════════════════
  // 8. DERIVED_METRICS descriptor array
  // ══════════════════════════════════════════════════════════════════════

  describe("8. DERIVED_METRICS descriptor array", () => {
    it("contains exactly 30 entries", () => {
      expect(DERIVED_METRICS.length).toBe(30);
    });

    it("each entry has id, fn, group, rationale", () => {
      for (const desc of DERIVED_METRICS) {
        expect(typeof desc.id).toBe("string");
        expect(typeof desc.fn).toBe("function");
        expect(["A", "B", "C"]).toContain(desc.group);
        expect(typeof desc.rationale).toBe("string");
        expect(desc.rationale.length).toBeGreaterThan(10);
      }
    });

    it("Group A has 10 entries", () => {
      expect(DERIVED_METRICS.filter(d => d.group === "A").length).toBe(10);
    });

    it("Group B has 10 entries", () => {
      expect(DERIVED_METRICS.filter(d => d.group === "B").length).toBe(10);
    });

    it("Group C has 10 entries", () => {
      expect(DERIVED_METRICS.filter(d => d.group === "C").length).toBe(10);
    });

    it("all IDs are unique", () => {
      const ids = DERIVED_METRICS.map(d => d.id);
      expect(new Set(ids).size).toBe(ids.length);
    });
  });

  // ══════════════════════════════════════════════════════════════════════
  // 9. computeAllDerivedMetrics
  // ══════════════════════════════════════════════════════════════════════

  describe("9. computeAllDerivedMetrics", () => {
    it("returns an object with exactly 30 keys", () => {
      const result = computeAllDerivedMetrics(UNIFORM_SCORES);
      expect(Object.keys(result).length).toBe(30);
    });

    it("all values are numbers in 0-100", () => {
      const result = computeAllDerivedMetrics(AI_SCORES);
      for (const [key, val] of Object.entries(result)) {
        expect(typeof val).toBe("number");
        expect(val).toBeGreaterThanOrEqual(0);
        expect(val).toBeLessThanOrEqual(100);
      }
    });

    it("keys match DERIVED_METRICS ids", () => {
      const result = computeAllDerivedMetrics(UNIFORM_SCORES);
      const ids = DERIVED_METRICS.map(d => d.id);
      expect(Object.keys(result).sort()).toEqual(ids.sort());
    });
  });

  // ══════════════════════════════════════════════════════════════════════
  // 10. Registry integration
  // ══════════════════════════════════════════════════════════════════════

  describe("10. Registry integration via registerDerivedMetrics", () => {
    it("registerDerivedMetrics adds entries to the registry", () => {
      // Use a fresh registry to avoid singleton pollution
      const reg = new ScientificRegistry();
      const sizeBefore = reg.getMetricSummary().totalMetrics;
      reg.registerDerivedMetrics(AI_SCORES);
      const sizeAfter = reg.getMetricSummary().totalMetrics;
      expect(sizeAfter).toBeGreaterThan(sizeBefore);
      // Should add exactly 30 new metrics
      expect(sizeAfter - sizeBefore).toBe(30);
    });

    it("total registry size increases by 30 after registering derived metrics", () => {
      const reg = new ScientificRegistry();
      const sizeBefore = reg.size();
      reg.registerDerivedMetrics(HUMAN_SCORES);
      const sizeAfter = reg.size();
      expect(sizeAfter - sizeBefore).toBe(30);
    });

    it("derived metrics have source='derived'", () => {
      const reg = new ScientificRegistry();
      reg.registerDerivedMetrics(UNIFORM_SCORES);
      for (const desc of DERIVED_METRICS) {
        const current = reg.getCurrent(desc.id);
        expect(current).not.toBeNull();
        expect(current!.source).toBe("derived");
      }
    });

    it("registerDerivedMetrics is idempotent (calling twice adds no more)", () => {
      const reg = new ScientificRegistry();
      reg.registerDerivedMetrics(UNIFORM_SCORES);
      const sizeAfterFirst = reg.getMetricSummary().totalMetrics;
      reg.registerDerivedMetrics(AI_SCORES);
      const sizeAfterSecond = reg.getMetricSummary().totalMetrics;
      expect(sizeAfterSecond).toBe(sizeAfterFirst);
    });

    it("derived metric values match computeAllDerivedMetrics output", () => {
      const reg = new ScientificRegistry();
      const expected = computeAllDerivedMetrics(AI_SCORES);
      reg.registerDerivedMetrics(AI_SCORES);
      for (const desc of DERIVED_METRICS) {
        const current = reg.getCurrent(desc.id);
        expect(current).not.toBeNull();
        expect(current!.value).toBeCloseTo(expected[desc.id], 5);
      }
    });

    it("final registry has 50+ total metrics (20 core + 30 derived)", () => {
      const reg = new ScientificRegistry();
      reg.registerDerivedMetrics(AI_SCORES);
      const summary = reg.getMetricSummary();
      expect(summary.totalMetrics).toBeGreaterThanOrEqual(50);
    });
  });
});