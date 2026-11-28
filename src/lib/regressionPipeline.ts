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
  delta?: Record<string, number>
}

export interface RegressionResult {
  timestamp: string
  totalSources: number
  passed: number
  failed: number
  sources: RegressionSourceResult[]
  deltas?: PerMetricDelta[]
}

export interface PerMetricDelta {
  metricId: string
  label: string
  before: number
  after: number
  delta: number
  source: string
}

const THRESHOLD = 40
const METRIC_LABELS: Record<string, string> = {
  burstinessScore: 'Burstiness', transitionScore: 'Transitions', perfectionScore: 'Perfection',
  voiceScore: 'Voix', perplexityScore: 'Perplexité', vocabularyScore: 'Vocabulaire',
  depthScore: 'Profondeur', structureScore: 'Structure', semanticRepetitionScore: 'Rép. sémantique',
  personalizationScore: 'Personnalisation', paraphraseScore: 'Paraphrase', styleScore: 'Style',
}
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

  // Compute per-metric deltas against previous run
  const deltas = computeDeltas(sourceResults)

  return {
    timestamp: new Date().toISOString(),
    totalSources: sourceResults.length,
    passed,
    failed: sourceResults.length - passed,
    sources: sourceResults,
    deltas,
  }
}

/** Load previous run from localStorage and compute per-metric deltas. */
function computeDeltas(sources: RegressionSourceResult[]): PerMetricDelta[] {
  try {
    const raw = localStorage.getItem('unrobot-last-regression')
    if (!raw) return []
    const prev: RegressionResult = JSON.parse(raw)
    const deltas: PerMetricDelta[] = []
    for (const src of sources) {
      const prevSrc = prev.sources.find(p => p.source === src.source)
      if (!prevSrc) continue
      for (const d of src.details) {
        const prevDetail = prevSrc.details.find(p => p.metricId === d.metricId)
        if (!prevDetail) continue
        deltas.push({
          metricId: d.metricId,
          label: METRIC_LABELS[d.metricId] || d.metricId,
          before: prevDetail.score,
          after: d.score,
          delta: Math.round((d.score - prevDetail.score) * 100) / 100,
          source: src.source,
        })
      }
    }
    return deltas
  } catch {
    return []
  }
}

/** Persist regression result for future delta comparisons. */
export function persistRegression(result: RegressionResult): void {
  try {
    localStorage.setItem('unrobot-last-regression', JSON.stringify(result))
  } catch { /* silent */ }
}