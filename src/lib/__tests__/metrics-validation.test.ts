/**
 * Metrics Validation Pipeline — UnRobot V2
 *
 * Continuous process for validating new metrics against the benchmark corpus.
 * Any new metric must pass correlation, impact, and separation tests.
 *
 * Usage: npx vitest run src/lib/__tests__/metrics-validation.test.ts
 */

import { describe, it, expect } from 'vitest'
import { analyzeText } from '../textAnalysis'
import { BENCHMARK_CORPUS } from '../../../benchmarks/corpus-minimal'

// ── Pipeline: validate a metric ────────────────────────────────

interface MetricValidationResult {
  metricId: string
  corpusResults: { id: string; source: string; value: number }[]
  humanAvg: number
  aiAvg: number
  separation: number
  humanVariance: number
  aiVariance: number
  recommendation: 'integrate' | 'investigate' | 'reject'
  reasons: string[]
}

/**
 * Validates a metric against the benchmark corpus.
 *
 * Criteria:
 * 1. Separation: AI avg should differ from human avg by ≥ 5 points (0-100 scale)
 * 2. Consistency: variance within group should be < 400 (std dev < 20)
 * 3. Direction: metric should be meaningfully different, not noise
 */
function validateMetric(
  metricId: string,
  extractor: (result: ReturnType<typeof analyzeText>) => number,
): MetricValidationResult {
  const reasons: string[] = []
  const corpusResults = BENCHMARK_CORPUS.map(sample => {
    const result = analyzeText(sample.text)
    return {
      id: sample.id,
      source: sample.source,
      value: extractor(result),
    }
  })

  const humanResults = corpusResults.filter(r => r.source === 'human')
  const aiResults = corpusResults.filter(r => r.source !== 'human')

  const avg = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length
  const variance = (arr: number[]) => {
    const m = avg(arr)
    return arr.reduce((sum, v) => sum + (v - m) ** 2, 0) / arr.length
  }

  const humanAvg = avg(humanResults.map(r => r.value))
  const aiAvg = avg(aiResults.map(r => r.value))
  const separation = Math.abs(aiAvg - humanAvg)
  const humanVariance = variance(humanResults.map(r => r.value))
  const aiVariance = variance(aiResults.map(r => r.value))

  let recommendation: MetricValidationResult['recommendation'] = 'integrate'

  // Check 1: Separation
  if (separation < 5) {
    reasons.push(`Low separation: ${separation.toFixed(1)} points between human (${humanAvg.toFixed(1)}) and AI (${aiAvg.toFixed(1)}). Threshold: ≥ 5.`)
    recommendation = 'reject'
  }

  // Check 2: Human variance (consistency)
  if (humanVariance > 400) {
    reasons.push(`High human variance: ${humanVariance.toFixed(0)} (std dev ${Math.sqrt(humanVariance).toFixed(1)}). Human texts should score consistently.`)
    if (recommendation === 'integrate') recommendation = 'investigate'
  }

  // Check 3: AI variance (consistency)
  if (aiVariance > 600) {
    reasons.push(`High AI variance: ${aiVariance.toFixed(0)} (std dev ${Math.sqrt(aiVariance).toFixed(1)}). AI texts should score consistently.`)
    if (recommendation === 'integrate') recommendation = 'investigate'
  }

  // Check 4: Not all zeros
  if (corpusResults.every(r => r.value === 0)) {
    reasons.push('Metric returns 0 for all texts — likely not implemented or not triggered.')
    recommendation = 'reject'
  }

  return {
    metricId,
    corpusResults,
    humanAvg: Math.round(humanAvg * 100) / 100,
    aiAvg: Math.round(aiAvg * 100) / 100,
    separation: Math.round(separation * 100) / 100,
    humanVariance: Math.round(humanVariance * 100) / 100,
    aiVariance: Math.round(aiVariance * 100) / 100,
    recommendation,
    reasons,
  }
}

// ── Existing metrics to validate ───────────────────────────────

const METRICS_TO_VALIDATE = [
  { id: 'score', extract: (r: ReturnType<typeof analyzeText>) => r.score },
  { id: 'burstiness', extract: (r: ReturnType<typeof analyzeText>) => r.burstinessScore },
  { id: 'vocabulary', extract: (r: ReturnType<typeof analyzeText>) => r.vocabularyScore },
  { id: 'transition', extract: (r: ReturnType<typeof analyzeText>) => r.transitionScore },
  { id: 'perfection', extract: (r: ReturnType<typeof analyzeText>) => r.perfectionScore },
  { id: 'voice', extract: (r: ReturnType<typeof analyzeText>) => r.voiceScore },
  { id: 'perplexity', extract: (r: ReturnType<typeof analyzeText>) => r.perplexityScore },
  { id: 'depth', extract: (r: ReturnType<typeof analyzeText>) => r.depthScore },
  { id: 'structure', extract: (r: ReturnType<typeof analyzeText>) => r.structureScore },
  { id: 'semanticRepetition', extract: (r: ReturnType<typeof analyzeText>) => r.semanticRepetitionScore },
  { id: 'personalization', extract: (r: ReturnType<typeof analyzeText>) => r.personalizationScore },
  { id: 'paraphrase', extract: (r: ReturnType<typeof analyzeText>) => r.paraphraseScore },
  { id: 'style', extract: (r: ReturnType<typeof analyzeText>) => r.styleScore },
  { id: 'forensics', extract: (r: ReturnType<typeof analyzeText>) => r.forensicsScore },
  { id: 'patternCount', extract: (r: ReturnType<typeof analyzeText>) => r.patternCount },
  { id: 'sucks', extract: (r: ReturnType<typeof analyzeText>) => r.sucksScore },
]

// ── Tests ──────────────────────────────────────────────────────

describe('Metrics Validation Pipeline', () => {
  const results: MetricValidationResult[] = []

  for (const metric of METRICS_TO_VALIDATE) {
    it(`validates metric: ${metric.id}`, () => {
      const result = validateMetric(metric.id, metric.extract)
      results.push(result)

      console.log(
        `  [${metric.id.padEnd(20)}] human=${result.humanAvg.toString().padStart(6)} ai=${result.aiAvg.toString().padStart(6)} sep=${result.separation.toString().padStart(6)} → ${result.recommendation}`,
      )

      if (result.reasons.length > 0) {
        for (const reason of result.reasons) {
          console.log(`    ⚠ ${reason}`)
        }
      }

      // The pipeline is diagnostic — it reports findings, doesn't block.
      // Rejected metrics are informational: they may still be useful
      // in combination with other metrics or on a larger corpus.
    })
  }

  it('prints validation summary', () => {
    const toIntegrate = results.filter(r => r.recommendation === 'integrate')
    const toInvestigate = results.filter(r => r.recommendation === 'investigate')
    const toReject = results.filter(r => r.recommendation === 'reject')

    console.log('\n  ── Metrics Validation Summary ──')
    console.log(`  Integrate   : ${toIntegrate.length} metrics`)
    console.log(`  Investigate : ${toInvestigate.length} metrics`)
    console.log(`  Reject      : ${toReject.length} metrics`)

    if (toReject.length > 0) {
      console.log('\n  Rejected metrics:')
      for (const r of toReject) {
        console.log(`    - ${r.metricId}: ${r.reasons[0]}`)
      }
    }

    if (toInvestigate.length > 0) {
      console.log('\n  Metrics to investigate:')
      for (const r of toInvestigate) {
        console.log(`    - ${r.metricId}: ${r.reasons[0]}`)
      }
    }

    // Summary assertion: at least half of metrics should be integrable
    expect(toIntegrate.length).toBeGreaterThanOrEqual(results.length / 2)
  })
})