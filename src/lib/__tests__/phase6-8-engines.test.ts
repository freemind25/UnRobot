/**
 * Tests for Phase 6-8 engines.
 */

import { describe, it, expect } from 'vitest'
import { findProtectedRanges, isProtected, DEFAULT_PROTECTION } from '../protectionEngine'
import { computeDiff, compareBeforeAfter } from '../diffEngine'
import { buildSentenceTimeline, runDetectionSimulation } from '../forensicsEngines'
import { analyzeText } from '../textAnalysis'
import type { ProtectionConfig } from '../humanizationV2'

const AI_TEXT = `Il est important de noter que cette question est complexe. En effet, les études ont démontré que les aspects sont variés. De plus, il convient de souligner les recherches récentes. En outre, il est essentiel de prendre en compte les perspectives. Par conséquent, il apparaît clairement que cette approche est pertinente.`

describe('Phase 6 — Protection Engine', () => {
  it('finds no ranges with default config', () => {
    const ranges = findProtectedRanges(AI_TEXT, DEFAULT_PROTECTION)
    expect(ranges).toHaveLength(0)
  })

  it('finds keyword ranges', () => {
    const config: ProtectionConfig = { ...DEFAULT_PROTECTION, protectedKeywords: ['important'] }
    const ranges = findProtectedRanges(AI_TEXT, config)
    expect(ranges.length).toBeGreaterThan(0)
    expect(ranges[0].reason).toBe('keyword')
  })

  it('protects quoted citations', () => {
    const text = 'Il a dit "bonjour le monde" et puis est parti.'
    const config: ProtectionConfig = { ...DEFAULT_PROTECTION, protectCitations: true }
    const ranges = findProtectedRanges(text, config)
    expect(ranges.some(r => r.reason === 'citation')).toBe(true)
  })

  it('protects medical terminology', () => {
    const text = 'Prendre 200mg ibuprofen trois fois par jour.'
    const config: ProtectionConfig = { ...DEFAULT_PROTECTION, protectedDomains: ['medical'] }
    const ranges = findProtectedRanges(text, config)
    expect(ranges.length).toBeGreaterThan(0)
  })

  it('isProtected returns true within range', () => {
    const config: ProtectionConfig = { ...DEFAULT_PROTECTION, protectedKeywords: ['important'] }
    const ranges = findProtectedRanges(AI_TEXT, config)
    if (ranges.length > 0) {
      expect(isProtected(ranges[0].start + 1, ranges)).toBe(true)
    }
  })
})

describe('Phase 6 — Diff Engine', () => {
  it('equal texts produce only equal segments', () => {
    const diffs = computeDiff('hello world', 'hello world')
    expect(diffs.every(d => d.type === 'equal')).toBe(true)
  })

  it('different texts produce non-equal segments', () => {
    const diffs = computeDiff('hello world', 'bonjour monde')
    const changed = diffs.filter(d => d.type !== 'equal')
    expect(changed.length).toBeGreaterThan(0)
  })

  it('compareBeforeAfter returns valid stats', () => {
    const result = compareBeforeAfter('A B C. D E F.', 'A X C. D Y F.')
    expect(result.stats.wordsModified).toBeGreaterThan(0)
    expect(result.stats.totalSentences).toBe(2)
    expect(result.stylePreservation.meaningPreservation).toBeGreaterThan(0)
  })
})

describe('Phase 7-8 — Forensics Engines', () => {
  it('buildSentenceTimeline produces entries for each sentence', () => {
    const result = analyzeText(AI_TEXT)
    const timeline = buildSentenceTimeline(AI_TEXT, result)
    expect(timeline.length).toBeGreaterThan(0)
    for (const entry of timeline) {
      expect(entry.text.length).toBeGreaterThan(0)
      expect(entry.aiScore).toBeGreaterThanOrEqual(0)
      expect(entry.aiScore).toBeLessThanOrEqual(100)
      expect(['clean', 'suspicious', 'flagged']).toContain(entry.status)
    }
  })

  it('detection simulation has 4 axes with no global score', () => {
    const result = analyzeText(AI_TEXT)
    const sim = runDetectionSimulation(result)
    expect(sim.axes).toHaveLength(4)
    expect(sim.axes.every(a => ['natural', 'ambiguous', 'suspicious'].includes(a.assessment))).toBe(true)
    // No global score field — DetectionSimulationResult has no 'score' property
    expect('score' in sim).toBe(false)
  })

  it('detection simulation gives AI text at least one non-natural axis', () => {
    const result = analyzeText(AI_TEXT)
    const sim = runDetectionSimulation(result)
    const nonNatural = sim.axes.filter(a => a.assessment !== 'natural')
    expect(nonNatural.length).toBeGreaterThan(0)
  })
})