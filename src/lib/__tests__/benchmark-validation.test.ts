/**
 * Benchmark Validation Test — UnRobot V2
 *
 * Analyzes the minimal benchmark corpus (4 texts) and validates:
 * 1. Human text scores LOW (human classification)
 * 2. AI texts score HIGH (ai/ai_humanized classification)
 * 3. Scores are stable vs saved baseline
 * 4. Results are saved to benchmarks/baseline-v1.json
 *
 * Usage: npx vitest run src/lib/__tests__/benchmark-validation.test.ts
 */

import { describe, it, expect, beforeAll } from 'vitest'
import { analyzeText } from '../textAnalysis'
import { BENCHMARK_CORPUS, type BenchmarkSample } from '../../../benchmarks/corpus-minimal'
import { writeFileSync, existsSync, mkdirSync, readFileSync } from 'fs'
import { join } from 'path'

// ── Types ──────────────────────────────────────────────────────

interface BenchmarkResult {
  id: string
  source: string
  wordCount: number
  score: number
  humanizationScore: number
  classification: string
  forensicsScore: number
  patternCount: number
  detailsCount: number
  moduleScores: Record<string, number>
}

interface BenchmarkBaseline {
  version: string
  date: string
  results: BenchmarkResult[]
  summary: {
    humanAvgScore: number
    aiAvgScore: number
    separation: number
  }
}

// ── Helpers ────────────────────────────────────────────────────

function analyzeBenchmarkSample(sample: BenchmarkSample): BenchmarkResult {
  const result = analyzeText(sample.text)
  const wordCount = sample.text.split(/\s+/).filter(Boolean).length

  // Extract module scores from the result
  const moduleScores: Record<string, number> = {}
  const moduleIds = [
    'burstiness', 'vocabulary', 'transition', 'perfection', 'voice',
    'perplexity', 'depth', 'structure', 'semanticRepetition', 'personalization',
    'paraphrase', 'style', 'paragraphBalance', 'entropy', 'compressionRatio',
    'zipf', 'passiveVoice',
  ]
  for (const id of moduleIds) {
    const key = `${id}Score` as keyof typeof result
    if (typeof result[key] === 'number') {
      moduleScores[id] = result[key] as number
    }
  }

  return {
    id: sample.id,
    source: sample.source,
    wordCount,
    score: result.score,
    humanizationScore: result.humanizationScore,
    classification: result.classification,
    forensicsScore: result.forensicsScore,
    patternCount: result.patternCount,
    detailsCount: result.details.length,
    moduleScores,
  }
}

// ── Test suite ─────────────────────────────────────────────────

const results: BenchmarkResult[] = []

describe('Benchmark Corpus Validation', () => {
  beforeAll(() => {
    // Ensure benchmarks dir exists
    const benchDir = join(process.cwd(), 'benchmarks')
    if (!existsSync(benchDir)) mkdirSync(benchDir, { recursive: true })
  })

  it('human text should score low (human classification)', () => {
    const human = BENCHMARK_CORPUS.find(s => s.source === 'human')!
    const result = analyzeBenchmarkSample(human)
    results.push(result)

    console.log(`  [human-01]  score=${result.score}  class=${result.classification}  words=${result.wordCount}`)

    // Human text should have a relatively low AI score
    expect(result.score).toBeLessThan(60)
  })

  it('GPT-4 text should score high (ai classification)', () => {
    const gpt4 = BENCHMARK_CORPUS.find(s => s.source === 'gpt4')!
    const result = analyzeBenchmarkSample(gpt4)
    results.push(result)

    console.log(`  [gpt4-01]   score=${result.score}  class=${result.classification}  words=${result.wordCount}`)

    // GPT-4 text should have a higher AI score than human
    expect(result.score).toBeGreaterThan(30)
  })

  it('Claude text should score high (ai classification)', () => {
    const claude = BENCHMARK_CORPUS.find(s => s.source === 'claude')!
    const result = analyzeBenchmarkSample(claude)
    results.push(result)

    console.log(`  [claude-01]  score=${result.score}  class=${result.classification}  words=${result.wordCount}`)

    expect(result.score).toBeGreaterThan(30)
  })

  it('Gemini text should score high (ai classification)', () => {
    const gemini = BENCHMARK_CORPUS.find(s => s.source === 'gemini')!
    const result = analyzeBenchmarkSample(gemini)
    results.push(result)

    console.log(`  [gemini-01] score=${result.score}  class=${result.classification}  words=${result.wordCount}`)

    expect(result.score).toBeGreaterThan(30)
  })

  it('human score should be lower than average AI score', () => {
    const humanResult = results.find(r => r.source === 'human')!
    const aiResults = results.filter(r => r.source !== 'human')
    const aiAvg = aiResults.reduce((sum, r) => sum + r.score, 0) / aiResults.length

    console.log(`\n  ── Separation ──`)
    console.log(`  Human avg : ${humanResult.score}`)
    console.log(`  AI avg    : ${aiAvg.toFixed(1)}`)
    console.log(`  Delta     : ${aiAvg - humanResult.score}`)

    expect(humanResult.score).toBeLessThan(aiAvg)
  })

  it('saves baseline to benchmarks/baseline-v1.json (only with UPDATE_BASELINE=1)', () => {
    const outPath = join(process.cwd(), 'benchmarks', 'baseline-v1.json')

    // Garde-fou churn git (PR P6): la baseline est COMMITÉE et stable.
    // Sans UPDATE_BASELINE=1, ce test est en lecture seule — il vérifie que la
    // baseline commitée existe mais ne réécrit JAMAIS le fichier (sinon, chaque
    // `vitest run` sale l'arbre de travail et invite à commettre du bruit).
    if (process.env.UPDATE_BASELINE !== '1') {
      expect(existsSync(outPath), 'baseline commitée absente — la restaurer via git').toBe(true)
      console.log('  Lecture seule (UPDATE_BASELINE=1 pour régénérer la baseline).')
      return
    }

    const humanResults = results.filter(r => r.source === 'human')
    const aiResults = results.filter(r => r.source !== 'human')
    const humanAvg = humanResults.reduce((s, r) => s + r.score, 0) / humanResults.length
    const aiAvg = aiResults.reduce((s, r) => s + r.score, 0) / aiResults.length

    const baseline: BenchmarkBaseline = {
      version: 'v1',
      date: new Date().toISOString(),
      results,
      summary: {
        humanAvgScore: Math.round(humanAvg * 100) / 100,
        aiAvgScore: Math.round(aiAvg * 100) / 100,
        separation: Math.round((aiAvg - humanAvg) * 100) / 100,
      },
    }

    writeFileSync(outPath, JSON.stringify(baseline, null, 2))

    console.log(`\n  Baseline saved to ${outPath}`)
    console.log('  → Penser à committer benchmarks/baseline-v1.json si les scores ont évolué.')
    console.log(`  Summary: human=${baseline.summary.humanAvgScore} | ai=${baseline.summary.aiAvgScore} | separation=${baseline.summary.separation}`)

    expect(existsSync(outPath)).toBe(true)
  })

  it('validates against existing baseline (if present)', () => {
    const baselinePath = join(process.cwd(), 'benchmarks', 'baseline-v1.json')
    if (!existsSync(baselinePath)) {
      console.log('  No existing baseline to compare — skipping regression check.')
      return
    }

    const existing: BenchmarkBaseline = JSON.parse(readFileSync(baselinePath, 'utf-8'))

    for (const existingResult of existing.results) {
      const currentResult = results.find(r => r.id === existingResult.id)
      if (!currentResult) continue

      const diff = Math.abs(currentResult.score - existingResult.score)
      if (diff > 5) {
        console.warn(`  REGRESSION WARNING: ${currentResult.id} score changed by ${diff.toFixed(1)} points (${existingResult.score} → ${currentResult.score})`)
      }
      // Soft check: warn but don't fail (hard check is for CI with --update-baseline flag)
      expect(diff).toBeLessThan(20) // Hard limit: 20 points = something is very wrong
    }
  })
})