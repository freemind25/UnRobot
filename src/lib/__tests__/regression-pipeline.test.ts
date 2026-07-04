/**
 * Tests for the regression pipeline — Phase 13-14
 */
import { describe, it, expect } from 'vitest'
import { runRegression } from '../regressionPipeline'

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
})