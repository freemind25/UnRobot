/**
 * Tests for dashboardStore (Zustand) — Observatory Phase 4
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { useDashboardStore } from '../dashboardStore'
import { CorpusType } from '../corpusSchema'
import type { V3BenchmarkResult, V3CorpusManifest } from '../corpusSchema'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeResult(overrides: Partial<V3BenchmarkResult['metrics']> & { version: string; corpusId?: string }): V3BenchmarkResult {
  return {
    benchmarkId: 'test-bench',
    corpusId: overrides.corpusId ?? 'S-001',
    version: overrides.version,
    timestamp: new Date().toISOString(),
    metrics: {
      precision: overrides.precision ?? 0.85,
      recall: overrides.recall ?? 0.80,
      f1Score: overrides.f1Score ?? 0.82,
      accuracy: overrides.accuracy ?? 0.90,
      falsePositiveRate: overrides.falsePositiveRate ?? 0.05,
      falseNegativeRate: overrides.falseNegativeRate ?? 0.20,
      indeterminateRate: overrides.indeterminateRate ?? 0.03,
    },
  }
}

function makeManifest(id: string, source: string, totalSamples = 100): V3CorpusManifest {
  return {
    id,
    name: `Test ${id}`,
    version: '1.0.0',
    type: CorpusType.AI_GENERATED,
    source: source as V3CorpusManifest['source'],
    language: 'fr',
    createdAt: new Date().toISOString(),
    checksum: 'a'.repeat(64),
    stats: {
      totalSamples,
      avgWordCount: 200,
      minWordCount: 50,
      maxWordCount: 500,
      avgSentenceCount: 10,
      domainDistribution: {},
      // avgWordCount 200 → tous les échantillons tombent dans le bucket "medium".
      lengthDistribution: { short: 0, medium: totalSamples, long: 0 },
    },
  }
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('dashboardStore', () => {
  beforeEach(() => {
    useDashboardStore.getState().reset()
  })

  describe('initial state', () => {
    it('starts uninitialised with empty snapshot', () => {
      const state = useDashboardStore.getState()
      expect(state.initialized).toBe(false)
      expect(state.benchmarkHistory).toHaveLength(0)
      expect(state.manifests).toHaveLength(0)
      expect(state.snapshot.overall.f1Score).toBe(0)
      expect(state.snapshot.byLLM).toEqual({})
      expect(state.snapshot.metricsTimeline).toHaveLength(0)
      expect(state.deltas).toHaveLength(0)
      expect(state.activeTab).toBe('overview')
      expect(state.error).toBeNull()
    })
  })

  describe('addBenchmarkResults', () => {
    it('sets initialized to true and populates snapshot', () => {
      const result = makeResult({ version: '1.0.0', f1Score: 0.92 })
      useDashboardStore.getState().addBenchmarkResults([result])

      const state = useDashboardStore.getState()
      expect(state.initialized).toBe(true)
      expect(state.benchmarkHistory).toHaveLength(1)
      expect(state.snapshot.version).toBe('1.0.0')
      expect(state.snapshot.overall.f1Score).toBe(0.92)
      expect(state.snapshot.overall.precision).toBe(0.85)
    })

    it('accumulates multiple results', () => {
      const r1 = makeResult({ version: '1.0.0', f1Score: 0.80 })
      const r2 = makeResult({ version: '1.1.0', f1Score: 0.90 })

      useDashboardStore.getState().addBenchmarkResults([r1])
      useDashboardStore.getState().addBenchmarkResults([r2])

      const state = useDashboardStore.getState()
      expect(state.benchmarkHistory).toHaveLength(2)
      expect(state.snapshot.version).toBe('1.1.0')
      expect(state.snapshot.metricsTimeline).toHaveLength(2)
    })

    it('computes deltas when a previous snapshot exists', () => {
      const r1 = makeResult({ version: '1.0.0', f1Score: 0.80, precision: 0.78, recall: 0.82, indeterminateRate: 0.05 })
      const r2 = makeResult({ version: '1.1.0', f1Score: 0.90, precision: 0.88, recall: 0.92, indeterminateRate: 0.03 })

      useDashboardStore.getState().addBenchmarkResults([r1])
      useDashboardStore.getState().addBenchmarkResults([r2])

      const state = useDashboardStore.getState()
      expect(state.deltas).toHaveLength(4)
      const f1Delta = state.deltas.find(d => d.metric === 'F1 global')
      expect(f1Delta?.delta).toBeCloseTo(0.10, 4)
    })

    it('no deltas on first result', () => {
      const r1 = makeResult({ version: '1.0.0', f1Score: 0.85 })
      useDashboardStore.getState().addBenchmarkResults([r1])

      const state = useDashboardStore.getState()
      expect(state.deltas).toHaveLength(0)
      expect(state.previousSnapshot).toBeNull()
    })
  })

  describe('setManifests', () => {
    it('updates totalSamples from manifests', () => {
      const manifest = makeManifest('S-001', 'gpt-5', 250)
      const result = makeResult({ version: '1.0.0', corpusId: 'S-001' })

      useDashboardStore.getState().setManifests([manifest])
      useDashboardStore.getState().addBenchmarkResults([result])

      const state = useDashboardStore.getState()
      expect(state.snapshot.overall.totalSamples).toBe(250)
    })

    it('populates byLLM from manifests', () => {
      const m1 = makeManifest('S-001', 'gpt-5', 100)
      const m2 = makeManifest('S-002', 'claude', 100)
      const r1 = makeResult({ version: '1.0.0', corpusId: 'S-001', f1Score: 0.90 })
      const r2 = makeResult({ version: '1.0.0', corpusId: 'S-002', f1Score: 0.85 })

      useDashboardStore.getState().setManifests([m1, m2])
      useDashboardStore.getState().addBenchmarkResults([r1, r2])

      const state = useDashboardStore.getState()
      expect(Object.keys(state.snapshot.byLLM)).toContain('gpt-5')
      expect(Object.keys(state.snapshot.byLLM)).toContain('claude')
      expect(state.snapshot.byLLM['gpt-5'].f1).toBe(0.90)
    })
  })

  describe('setBenchmarkHistory', () => {
    it('replaces entire history', () => {
      const r1 = makeResult({ version: '1.0.0' })
      const r2 = makeResult({ version: '2.0.0' })

      useDashboardStore.getState().addBenchmarkResults([r1])
      useDashboardStore.getState().setBenchmarkHistory([r2])

      const state = useDashboardStore.getState()
      expect(state.benchmarkHistory).toHaveLength(1)
      expect(state.snapshot.version).toBe('2.0.0')
    })
  })

  describe('setActiveTab', () => {
    it('changes the active tab', () => {
      useDashboardStore.getState().setActiveTab('llm')
      expect(useDashboardStore.getState().activeTab).toBe('llm')

      useDashboardStore.getState().setActiveTab('timeline')
      expect(useDashboardStore.getState().activeTab).toBe('timeline')
    })
  })

  describe('refresh', () => {
    it('recomputes snapshot from current data', () => {
      const manifest = makeManifest('S-001', 'gpt-5', 500)
      const result = makeResult({ version: '1.0.0', corpusId: 'S-001' })

      useDashboardStore.getState().setManifests([manifest])
      useDashboardStore.getState().addBenchmarkResults([result])
      useDashboardStore.getState().setManifests([makeManifest('S-001', 'gpt-5', 999)])
      useDashboardStore.getState().refresh()

      expect(useDashboardStore.getState().snapshot.overall.totalSamples).toBe(999)
    })
  })

  describe('reset', () => {
    it('returns to initial state', () => {
      const result = makeResult({ version: '1.0.0' })
      useDashboardStore.getState().addBenchmarkResults([result])
      useDashboardStore.getState().setActiveTab('domains')

      useDashboardStore.getState().reset()

      const state = useDashboardStore.getState()
      expect(state.initialized).toBe(false)
      expect(state.benchmarkHistory).toHaveLength(0)
      expect(state.activeTab).toBe('overview')
      expect(state.snapshot.overall.f1Score).toBe(0)
    })
  })
})