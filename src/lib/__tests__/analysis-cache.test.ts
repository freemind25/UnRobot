/**
 * Analysis Cache Tests — LRU eviction, TTL, hit/miss.
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { analysisCache } from '../analysisCache'
import type { AIAnalysisResult } from '../textAnalysis'

const dummyResult = (id: number): AIAnalysisResult => ({
  score: id,
  perplexityScore: 0, burstinessScore: 0, transitionScore: 0, perfectionScore: 0,
  voiceScore: 0, vocabularyScore: 0, depthScore: 0, structureScore: 0,
  semanticRepetitionScore: 0, personalizationScore: 0, paraphraseScore: 0,
  styleScore: 0, paragraphBalanceScore: 0, entropyScore: 0, compressionRatioScore: 0,
  zipfScore: 0, passiveVoiceScore: 0, styleStabilityScore: 0, identityConfidenceScore: -1, styleDriftScore: -1,
  questionAvoidanceScore: 0, orthographicPerfectionScore: 0, structuralRichnessScore: 0, structuralUniformityScore: 0,
  humanizationScore: 100, sucksScore: 0,
  patternCount: 0, checklist: [], details: [],
  styleFingerprint: { sentenceLength: 0, vocabularyDensity: 0, connectorRate: 0, repetitionRate: 0, complexity: 0, personalMarkers: 0 },
  classification: 'human', classificationLabel: 'test', humanizationDetection: null, gptZero: null,
  forensicsScore: 0, forensics: null,
})

describe('AnalysisCache', () => {
  beforeEach(() => { analysisCache.clear() })

  it('cache miss returns null', () => {
    expect(analysisCache.get('hello')).toBeNull()
  })

  it('cache hit returns stored result', () => {
    analysisCache.set('hello', dummyResult(1))
    const r = analysisCache.get('hello')
    expect(r).not.toBeNull()
    expect(r!.score).toBe(1)
  })

  it('different text is a miss', () => {
    analysisCache.set('hello', dummyResult(1))
    expect(analysisCache.get('world')).toBeNull()
  })

  it('evicts oldest when over max size', () => {
    for (let i = 0; i < 12; i++) {
      analysisCache.set(`text-${i}`, dummyResult(i))
    }
    expect(analysisCache.size()).toBe(10)
    // First two entries should be evicted
    expect(analysisCache.get('text-0')).toBeNull()
    expect(analysisCache.get('text-1')).toBeNull()
    expect(analysisCache.get('text-2')).not.toBeNull()
  })

  it('clear empties the cache', () => {
    analysisCache.set('a', dummyResult(1))
    analysisCache.set('b', dummyResult(2))
    analysisCache.clear()
    expect(analysisCache.size()).toBe(0)
    expect(analysisCache.get('a')).toBeNull()
  })
})
