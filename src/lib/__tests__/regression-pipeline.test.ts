/**
 * Tests for the regression pipeline — Phase 13-14
 */
import { describe, it, expect, afterEach, vi } from 'vitest'
import { runRegression, persistRegression } from '../regressionPipeline'

const PREV_KEY = 'unrobot-last-regression'

afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('runRegression', () => {
  it('returns a valid RegressionResult', () => {
    const result = runRegression()
    expect(result.timestamp).toBeTruthy()
    expect(typeof result.totalSources).toBe('number')
    expect(typeof result.passed).toBe('number')
    expect(typeof result.failed).toBe('number')
    expect(Array.isArray(result.sources)).toBe(true)
  })

  it('has 9 sources', () => {
    const result = runRegression()
    expect(result.totalSources).toBe(9)
    expect(result.sources).toHaveLength(9)
  })

  it('human source passes (score < 40)', () => {
    const result = runRegression()
    const human = result.sources.find(s => s.source === 'human')
    expect(human).toBeDefined()
    expect(human!.score).toBeLessThan(40)
    expect(human!.passed).toBe(true)
  })

  it('at least 3 AI sources are detected (score > 40)', () => {
    const result = runRegression()
    const aiDetected = result.sources.filter(s => s.source !== 'human' && s.score > 40)
    expect(aiDetected.length).toBeGreaterThanOrEqual(3)
  })

  it('each source has metric details', () => {
    const result = runRegression()
    for (const src of result.sources) {
      expect(src.details.length).toBeGreaterThan(0)
      for (const d of src.details) {
        expect(d.metricId).toBeTruthy()
        expect(typeof d.score).toBe('number')
        expect(typeof d.passed).toBe('boolean')
      }
    }
  })

  it('returns no deltas without a previous run', () => {
    expect(runRegression().deltas).toEqual([])
  })

  it('computes zero deltas against the persisted run', () => {
    const first = runRegression()
    persistRegression(first)
    expect(localStorage.getItem(PREV_KEY)).toBeTruthy()

    const second = runRegression()
    expect(second.deltas).toHaveLength(second.totalSources * 12)
    expect(second.deltas![0]).toEqual({
      metricId: 'burstinessScore',
      label: 'Burstiness',
      before: first.sources[0].details[0].score,
      after: second.sources[0].details[0].score,
      delta: 0,
      source: first.sources[0].source,
    })
    expect(second.deltas!.every(d => d.delta === 0)).toBe(true)
  })

  it('skips sources and metrics missing from the previous run', () => {
    localStorage.setItem(PREV_KEY, JSON.stringify({
      timestamp: '2026-01-01T00:00:00.000Z',
      totalSources: 2,
      passed: 1,
      failed: 0,
      sources: [
        {
          source: 'human',
          score: 10,
          humanizationScore: 90,
          passed: true,
          details: [{ metricId: 'burstinessScore', score: 10, passed: true }],
        },
        {
          source: 'source-absente',
          score: 0,
          humanizationScore: 100,
          passed: true,
          details: [{ metricId: 'burstinessScore', score: 0, passed: true }],
        },
      ],
    }))

    const result = runRegression()
    const deltas = result.deltas ?? []
    expect(deltas).toHaveLength(1)
    expect(deltas[0]).toMatchObject({
      source: 'human',
      metricId: 'burstinessScore',
      before: 10,
      after: result.sources[0].details[0].score,
    })
  })

  it('returns no deltas when the persisted run is corrupted', () => {
    localStorage.setItem(PREV_KEY, '{bad')
    expect(runRegression().deltas).toEqual([])
  })

  it('swallows persistence errors', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded')
    })

    expect(() => persistRegression(runRegression())).not.toThrow()
  })
})