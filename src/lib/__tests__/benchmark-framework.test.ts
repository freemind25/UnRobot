import { describe, it, expect } from 'vitest'
import {
  runBenchmark,
  BENCHMARK_CONFIGS,
  type BenchmarkConfig,
  type AnalysisOutput,
} from '../observatory/benchmarkFramework'
import type { CorpusEntry } from '../extendedCorpus'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeEntry(overrides: Partial<CorpusEntry> & Pick<CorpusEntry, 'source'>): CorpusEntry {
  const isAI = overrides.source !== 'human'
  return {
    id: `test-${Math.random().toString(36).slice(2, 6)}`,
    label: `${overrides.source} — test domain`,
    // Encode ground-truth in the text so the mock classifier can read it
    text: isAI ? '[AI] Some sample text.' : '[HUMAN] Some sample text.',
    language: 'en',
    ...overrides,
  }
}

/** Perfect classifier — reads the ground-truth tag encoded in the text. */
const perfectClassifier: (text: string) => AnalysisOutput = (text) => {
  const isAI = text.startsWith('[AI]')
  return {
    score: isAI ? 0.9 : 0.1,
    classification: isAI ? 'ai' : 'human',
    forensicsScore: isAI ? 0.9 : 0.1,
    perfectionScore: isAI ? 0.9 : 0.1,
    voiceScore: isAI ? 0.9 : 0.1,
    depthScore: isAI ? 0.9 : 0.1,
    vocabularyScore: isAI ? 0.9 : 0.1,
  }
}

const config: BenchmarkConfig = {
  id: 'S-TEST',
  name: 'Test Benchmark',
  targetModel: 'gpt-5',
  corpusId: 'S-004',
  metrics: ['precision', 'recall', 'f1', 'indeterminateRate', 'falsePositiveRate'],
  threshold: 0.85,
  regressionDelta: 0.02,
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('benchmarkFramework', () => {
  // ---- Perfect classifier ------------------------------------------------

  describe('perfect classifier', () => {
    it('achieves 100% F1 on a mixed corpus', () => {
      const entries: CorpusEntry[] = [
        makeEntry({ id: 'ai-1', source: 'gpt-5', label: 'gpt-5 — essay' }),
        makeEntry({ id: 'ai-2', source: 'gpt-5', label: 'gpt-5 — blog' }),
        makeEntry({ id: 'ai-3', source: 'gpt-5', label: 'gpt-5 — code' }),
        makeEntry({ id: 'h-1', source: 'human', label: 'human — essay' }),
        makeEntry({ id: 'h-2', source: 'human', label: 'human — blog' }),
        makeEntry({ id: 'h-3', source: 'human', label: 'human — diary' }),
      ]

      const result = runBenchmark(entries, config, perfectClassifier)

      expect(result.totalSamples).toBe(6)
      expect(result.truePositive).toBe(3)
      expect(result.trueNegative).toBe(3)
      expect(result.falsePositive).toBe(0)
      expect(result.falseNegative).toBe(0)
      expect(result.indeterminate).toBe(0)
      expect(result.precision).toBe(1)
      expect(result.recall).toBe(1)
      expect(result.f1).toBe(1)
      expect(result.indeterminateRate).toBe(0)
      expect(result.falsePositiveRate).toBe(0)
      expect(result.passed).toBe(true)
    })
  })

  // ---- All-human corpus --------------------------------------------------

  describe('all-human corpus', () => {
    it('has 0 false positives with a perfect classifier', () => {
      const entries: CorpusEntry[] = Array.from({ length: 10 }, (_, i) =>
        makeEntry({ id: `h-${i}`, source: 'human', label: `human — domain-${i % 3}` }),
      )

      const result = runBenchmark(entries, config, perfectClassifier)

      expect(result.totalSamples).toBe(10)
      expect(result.falsePositive).toBe(0)
      expect(result.trueNegative).toBe(10)
      // No AI entries → precision/recall undefined (0 by convention)
      expect(result.precision).toBe(0) // TP+FP = 0
      expect(result.recall).toBe(0)   // TP+FN = 0
      expect(result.f1).toBe(0)
      expect(result.passed).toBe(false) // f1 < threshold
    })

    it('detects false positives when classifier flags humans as AI', () => {
      const alwaysAI: (text: string) => AnalysisOutput = () => ({
        score: 0.95,
        classification: 'ai',
        forensicsScore: 0.9,
        perfectionScore: 0.9,
        voiceScore: 0.9,
        depthScore: 0.9,
        vocabularyScore: 0.9,
      })

      const entries: CorpusEntry[] = Array.from({ length: 4 }, (_, i) =>
        makeEntry({ id: `h-${i}`, source: 'human', label: `human — blog` }),
      )

      const result = runBenchmark(entries, config, alwaysAI)

      expect(result.falsePositive).toBe(4)
      expect(result.trueNegative).toBe(0)
      expect(result.falsePositiveRate).toBe(1)
    })
  })

  // ---- Per-domain breakdown -----------------------------------------------

  describe('per-domain breakdown', () => {
    it('computes per-domain metrics from label categories', () => {
      const entries: CorpusEntry[] = [
        makeEntry({ id: 'a1', source: 'gpt-5', label: 'gpt-5 — essay' }),
        makeEntry({ id: 'a2', source: 'human', label: 'human — essay' }),
        makeEntry({ id: 'b1', source: 'gpt-5', label: 'gpt-5 — code' }),
        makeEntry({ id: 'b2', source: 'gpt-5', label: 'gpt-5 — code' }),
        makeEntry({ id: 'b3', source: 'human', label: 'human — code' }),
        makeEntry({ id: 'b4', source: 'human', label: 'human — code' }),
      ]

      const result = runBenchmark(entries, config, perfectClassifier)

      // "essay" domain: 1 TP (gpt-5), 1 TN (human) → 100% all around
      expect(result.perDomainResults['essay']).toEqual({
        precision: 1,
        recall: 1,
        f1: 1,
      })

      // "code" domain: 2 TP (gpt-5), 2 TN (human) → 100% all around
      expect(result.perDomainResults['code']).toEqual({
        precision: 1,
        recall: 1,
        f1: 1,
      })
    })

    it('falls back to source when no " — " separator in label', () => {
      const entries: CorpusEntry[] = [
        makeEntry({ id: 'x1', source: 'claude', label: 'claude' }),
      ]

      const result = runBenchmark(entries, config, perfectClassifier)
      expect(result.perDomainResults['claude']).toBeDefined()
    })
  })

  // ---- Regression delta --------------------------------------------------

  describe('regression delta', () => {
    it('passes when f1 >= threshold and no previousF1 provided', () => {
      const entries: CorpusEntry[] = [
        makeEntry({ id: 'a1', source: 'gpt-5', label: 'gpt-5 — essay' }),
        makeEntry({ id: 'h1', source: 'human', label: 'human — essay' }),
      ]

      const result = runBenchmark(entries, config, perfectClassifier)
      expect(result.passed).toBe(true)
      expect(result.previousF1).toBeUndefined()
      expect(result.delta).toBeUndefined()
    })

    it('computes delta when previousF1 is provided', () => {
      const entries: CorpusEntry[] = [
        makeEntry({ id: 'a1', source: 'gpt-5', label: 'gpt-5 — essay' }),
        makeEntry({ id: 'h1', source: 'human', label: 'human — essay' }),
      ]

      const result = runBenchmark(entries, config, perfectClassifier, 0.9)
      expect(result.previousF1).toBe(0.9)
      expect(result.delta).toBeCloseTo(0.1) // 1.0 - 0.9 = 0.1
      expect(result.passed).toBe(true)
    })

    it('fails when regression exceeds allowed delta', () => {
      // A classifier that gets 50% of AI entries right
      const mediocreClassifier: (text: string) => AnalysisOutput = (text) => ({
        score: 0.5,
        classification: 'ai', // always says ai → will FP on humans
        forensicsScore: 0.5,
        perfectionScore: 0.5,
        voiceScore: 0.5,
        depthScore: 0.5,
        vocabularyScore: 0.5,
      })

      const entries: CorpusEntry[] = [
        makeEntry({ id: 'a1', source: 'gpt-5', label: 'gpt-5 — essay' }),
        makeEntry({ id: 'a2', source: 'gpt-5', label: 'gpt-5 — blog' }),
        makeEntry({ id: 'h1', source: 'human', label: 'human — essay' }),
        makeEntry({ id: 'h2', source: 'human', label: 'human — blog' }),
      ]

      // previousF1 was 0.90, current is much lower
      const result = runBenchmark(entries, config, mediocreClassifier, 0.90)

      // 2 TP, 2 FP → precision = 0.5, recall = 1, f1 = 2/3 ≈ 0.667
      expect(result.f1).toBeCloseTo(2 / 3, 3)
      // Delta = 0.667 - 0.90 = -0.233, regressionDelta = 0.02 → FAIL
      expect(result.delta).toBeLessThan(-config.regressionDelta)
      expect(result.passed).toBe(false)
    })
  })

  // ---- Indeterminate handling --------------------------------------------

  describe('indeterminate classifications', () => {
    it('counts indeterminate separately (not TP, TN, FP, or FN)', () => {
      const alwaysIndeterminate: (text: string) => AnalysisOutput = () => ({
        score: 0.5,
        classification: 'indeterminate',
        forensicsScore: 0.5,
        perfectionScore: 0.5,
        voiceScore: 0.5,
        depthScore: 0.5,
        vocabularyScore: 0.5,
      })

      const entries: CorpusEntry[] = [
        makeEntry({ id: 'a1', source: 'gpt-5', label: 'gpt-5 — essay' }),
        makeEntry({ id: 'h1', source: 'human', label: 'human — essay' }),
      ]

      const result = runBenchmark(entries, config, alwaysIndeterminate)

      expect(result.indeterminate).toBe(2)
      expect(result.truePositive).toBe(0)
      expect(result.trueNegative).toBe(0)
      expect(result.falsePositive).toBe(0)
      expect(result.falseNegative).toBe(0)
      expect(result.indeterminateRate).toBe(1)
    })
  })

  // ---- BENCHMARK_CONFIGS export -------------------------------------------

  describe('BENCHMARK_CONFIGS', () => {
    it('contains exactly 5 configs (S-006 to S-010)', () => {
      expect(BENCHMARK_CONFIGS).toHaveLength(5)
    })

    it('has correct IDs in order', () => {
      const ids = BENCHMARK_CONFIGS.map(c => c.id)
      expect(ids).toEqual(['S-006', 'S-007', 'S-008', 'S-009', 'S-010'])
    })

    it('S-010 targets humanizers with threshold 0.70 and corpus S-005', () => {
      const s010 = BENCHMARK_CONFIGS.find(c => c.id === 'S-010')!
      expect(s010.targetModel).toBe('humanized')
      expect(s010.threshold).toBe(0.70)
      expect(s010.corpusId).toBe('S-005')
    })

    it('S-008 has lower threshold (0.80)', () => {
      const s008 = BENCHMARK_CONFIGS.find(c => c.id === 'S-008')!
      expect(s008.threshold).toBe(0.80)
      expect(s008.targetModel).toBe('gemini')
    })
  })

  // ---- Edge cases --------------------------------------------------------

  describe('edge cases', () => {
    it('handles empty corpus gracefully', () => {
      const result = runBenchmark([], config, perfectClassifier)
      expect(result.totalSamples).toBe(0)
      expect(result.f1).toBe(0)
      expect(result.passed).toBe(false) // f1 < threshold
    })

    it('handles all-AI corpus with all correctly detected', () => {
      const entries: CorpusEntry[] = Array.from({ length: 5 }, (_, i) =>
        makeEntry({ id: `a-${i}`, source: 'gpt-5', label: `gpt-5 — domain` }),
      )

      const result = runBenchmark(entries, config, perfectClassifier)

      expect(result.truePositive).toBe(5)
      expect(result.precision).toBe(1) // no FP
      expect(result.recall).toBe(1)
      expect(result.f1).toBe(1)
      expect(result.falsePositiveRate).toBe(0) // FP+TN = 0
    })
  })
})