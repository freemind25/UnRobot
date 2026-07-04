/**
 * Regression Pipeline — Phase 13-14
 *
 * Runs analyzeText() on the 9-source extended corpus and compares
 * results against expected thresholds (human < 40, AI > 40).
 */

import { analyzeText } from './textAnalysis'
import { getCorpusBySource, getCorpusSources } from './extendedCorpus'

export interface RegressionSourceResult {
  source: string
  score: number
  humanizationScore: number
  passed: boolean
  details: { metricId: string; score: number; passed: boolean }[]
}

export interface RegressionResult {
  timestamp: string
  totalSources: number
  passed: number
  failed: number
  sources: RegressionSourceResult[]
}

const THRESHOLD = 40
const METRIC_IDS = [
  'burstinessScore', 'transitionScore', 'perfectionScore', 'voiceScore',
  'perplexityScore', 'vocabularyScore', 'depthScore', 'structureScore',
  'semanticRepetitionScore', 'personalizationScore', 'paraphraseScore', 'styleScore',
] as const

export function runRegression(): RegressionResult {
  const sources = getCorpusSources()
  const sourceResults: RegressionSourceResult[] = []

  for (const source of sources) {
    const entries = getCorpusBySource(source)
    let totalScore = 0
    let totalHumanization = 0
    let count = 0

    const metricTotals: Record<string, number> = {}
    for (const mid of METRIC_IDS) metricTotals[mid] = 0

    for (const entry of entries) {
      const result = analyzeText(entry.text)
      totalScore += result.score
      totalHumanization += result.humanizationScore
      count++

      for (const mid of METRIC_IDS) {
        metricTotals[mid] += (result as unknown as Record<string, number>)[mid]
      }
    }

    const avgScore = count > 0 ? totalScore / count : 0
    const avgHumanization = count > 0 ? totalHumanization / count : 100

    const passed = source === 'human' ? avgScore < THRESHOLD : avgScore > THRESHOLD

    const details = METRIC_IDS.map(mid => {
      const avg = count > 0 ? metricTotals[mid] / count : 0
      const metricPassed = source === 'human' ? avg < THRESHOLD : avg > THRESHOLD
      return { metricId: mid, score: Math.round(avg * 100) / 100, passed: metricPassed }
    })

    sourceResults.push({
      source,
      score: Math.round(avgScore * 100) / 100,
      humanizationScore: Math.round(avgHumanization * 100) / 100,
      passed,
      details,
    })
  }

  const passed = sourceResults.filter(r => r.passed).length

  return {
    timestamp: new Date().toISOString(),
    totalSources: sourceResults.length,
    passed,
    failed: sourceResults.length - passed,
    sources: sourceResults,
  }
}