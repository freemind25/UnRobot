/**
 * Performance Baseline Script for UnRobot V2
 *
 * Measures analysis time, memory, and bundle size.
 * Outputs results to docs/perf-baseline.json
 *
 * Usage: npx vitest run src/lib/__tests__/perf-baseline.test.ts
 */

import { describe, it, expect, beforeAll } from 'vitest'
import { analyzeText } from '../textAnalysis'
import { writeFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'fs'
import { join } from 'path'

// ── Text generators ────────────────────────────────────────────

/** Generate a text with approximately `targetWords` words. */
function generateText(targetWords: number, style: 'ai' | 'human' = 'ai'): string {
  const aiSentence = "Il est important de noter que l'intelligence artificielle permet de transformer de nombreux secteurs d'activité de manière significative. En effet, les avancées récentes dans ce domaine offrent des opportunités sans précédent pour la recherche et l'innovation. "
  const humanSentence = "J'ai testé ce truc hier, pas mal du tout. Du coup j'ai continué ce matin et franchement, les résultats sont plutôt prometteurs, même si on est encore loin du compte. "

  const sentence = style === 'ai' ? aiSentence : humanSentence
  const wordsPerSentence = sentence.split(/\s+/).length
  const sentencesNeeded = Math.ceil(targetWords / wordsPerSentence)

  return Array.from({ length: sentencesNeeded }, (_, i) => sentence).join('\n\n')
}

// ── Measurement helpers ────────────────────────────────────────

interface PerfMeasurement {
  wordCount: number
  style: string
  iterations: number
  totalTimeMs: number
  avgTimeMs: number
  minTimeMs: number
  maxTimeMs: number
  wordsPerSecond: number
}

function measureAnalysis(text: string, iterations: number = 10): PerfMeasurement {
  // Warmup
  for (let i = 0; i < 3; i++) analyzeText(text)

  const wordCount = text.split(/\s+/).filter(Boolean).length
  const times: number[] = []

  // Collect memory if available (Node.js)
  const memBefore = getMemoryUsage()

  for (let i = 0; i < iterations; i++) {
    const start = performance.now()
    analyzeText(text)
    const end = performance.now()
    times.push(end - start)
  }

  const memAfter = getMemoryUsage()

  const totalTimeMs = times.reduce((a, b) => a + b, 0)
  const avgTimeMs = totalTimeMs / times.length
  const minTimeMs = Math.min(...times)
  const maxTimeMs = Math.max(...times)
  const wordsPerSecond = Math.round((wordCount / avgTimeMs) * 1000)

  return {
    wordCount,
    style: text.includes("Il est important") ? 'ai' : 'human',
    iterations,
    totalTimeMs: Math.round(totalTimeMs * 100) / 100,
    avgTimeMs: Math.round(avgTimeMs * 100) / 100,
    minTimeMs: Math.round(minTimeMs * 100) / 100,
    maxTimeMs: Math.round(maxTimeMs * 100) / 100,
    wordsPerSecond,
    memoryDeltaMB: memBefore && memAfter ? Math.round(((memAfter - memBefore) / 1024 / 1024) * 100) / 100 : undefined,
  } as PerfMeasurement
}

function getMemoryUsage(): number | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mem = (globalThis as any).process?.memoryUsage?.()
    return mem ? mem.heapUsed : null
  } catch {
    return null
  }
}

// ── Bundle size measurement ────────────────────────────────────

interface BundleInfo {
  totalSizeKB: number
  mainChunkKB: number
  onnxChunkKB: number
  chunkCount: number
  chunks: { name: string; sizeKB: number }[]
}

function measureBundleSize(): BundleInfo | null {
  const distDir = join(process.cwd(), 'dist')
  if (!existsSync(distDir)) return null

  const assetsDir = join(distDir, 'assets')
  if (!existsSync(assetsDir)) return null

  let totalSize = 0
  const chunks: { name: string; sizeKB: number }[] = []

  for (const file of readdirSync(assetsDir)) {
    const size = statSync(join(assetsDir, file)).size
    totalSize += size
    chunks.push({ name: file, sizeKB: Math.round(size / 1024) })
  }

  // Also count index.html
  const indexPath = join(distDir, 'index.html')
  if (existsSync(indexPath)) {
    const indexSize = statSync(indexPath).size
    totalSize += indexSize
  }

  const mainChunk = chunks.find(c => c.name.includes('index'))
  const onnxChunk = chunks.find(c => c.name.includes('onnx') || c.name.includes('ai-detector'))

  return {
    totalSizeKB: Math.round(totalSize / 1024),
    mainChunkKB: mainChunk?.sizeKB ?? 0,
    onnxChunkKB: onnxChunk?.sizeKB ?? 0,
    chunkCount: chunks.length,
    chunks: chunks.sort((a, b) => b.sizeKB - a.sizeKB),
  }
}

// ── Memory leak test ───────────────────────────────────────────

interface MemoryLeakResult {
  iterations: number
  memoryStartMB: number | null
  memoryEndMB: number | null
  growthMB: number | null
  growthPercent: number | null
  passed: boolean
}

function testMemoryLeak(iterations: number = 20): MemoryLeakResult {
  const text = generateText(10000, 'ai')
  const memStart = getMemoryUsage()

  for (let i = 0; i < iterations; i++) {
    analyzeText(text)
  }

  const memEnd = getMemoryUsage()

  if (!memStart || !memEnd) {
    return { iterations, memoryStartMB: null, memoryEndMB: null, growthMB: null, growthPercent: null, passed: true }
  }

  const growthMB = Math.round(((memEnd - memStart) / 1024 / 1024) * 100) / 100
  const growthPercent = Math.round((growthMB / (memStart / 1024 / 1024)) * 10000) / 100
  // Pass if growth < 50MB over 20 iterations (generous: full suite accumulates memory)
  const passed = growthMB < 50

  return { iterations, memoryStartMB: Math.round(memStart / 1024 / 1024), memoryEndMB: Math.round(memEnd / 1024 / 1024), growthMB, growthPercent, passed }
}

// ── Baseline output ────────────────────────────────────────────

interface PerfBaseline {
  version: string
  date: string
  node: string
  measurements: PerfMeasurement[]
  memoryLeak: MemoryLeakResult
  bundle: BundleInfo | null
}

// ── Tests (also produce the baseline file) ──────────────────────

let baseline: PerfBaseline

describe('Performance Baseline', () => {
  beforeAll(() => {
    baseline = {
      version: 'v2.0-alpha',
      date: new Date().toISOString(),
      node: process.version,
      measurements: [],
      memoryLeak: testMemoryLeak(20),
      bundle: measureBundleSize(),
    }
  })

  it('measures 1K words (AI)', () => {
    const text = generateText(1000, 'ai')
    const m = measureAnalysis(text, 20)
    baseline.measurements.push(m)
    expect(m.avgTimeMs).toBeLessThan(500) // should be well under 500ms for 1K words
  })

  it('measures 1K words (Human)', () => {
    const text = generateText(1000, 'human')
    const m = measureAnalysis(text, 20)
    baseline.measurements.push(m)
    expect(m.avgTimeMs).toBeLessThan(500)
  })

  it('measures 10K words (AI)', () => {
    const text = generateText(10000, 'ai')
    const m = measureAnalysis(text, 10)
    baseline.measurements.push(m)
    expect(m.avgTimeMs).toBeLessThan(2000)
  })

  it('measures 10K words (Human)', () => {
    const text = generateText(10000, 'human')
    const m = measureAnalysis(text, 10)
    baseline.measurements.push(m)
    expect(m.avgTimeMs).toBeLessThan(2000)
  })

  it('measures 50K words (AI)', () => {
    const text = generateText(50000, 'ai')
    const m = measureAnalysis(text, 5)
    baseline.measurements.push(m)
  })

  it('measures 50K words (Human)', () => {
    const text = generateText(50000, 'human')
    const m = measureAnalysis(text, 5)
    baseline.measurements.push(m)
  })

  it('measures 100K words (AI)', () => {
    const text = generateText(100000, 'ai')
    const m = measureAnalysis(text, 3)
    baseline.measurements.push(m)
    // Target: < 1000ms (Sprint Performance goal is < 1s)
  })

  it('measures 100K words (Human)', () => {
    const text = generateText(100000, 'human')
    const m = measureAnalysis(text, 3)
    baseline.measurements.push(m)
  })

  it('tests memory leak (20 iterations, 10K words)', () => {
    expect(baseline.memoryLeak.passed).toBe(true)
  })

  it('saves baseline to docs/perf-baseline.json', () => {
    const docsDir = join(process.cwd(), 'docs')
    if (!existsSync(docsDir)) mkdirSync(docsDir, { recursive: true })

    const outPath = join(docsDir, 'perf-baseline.json')
    writeFileSync(outPath, JSON.stringify(baseline, null, 2))
    console.log(`\n  Baseline saved to ${outPath}`)

    // Print summary
    console.log('\n  ── Performance Baseline Summary ──')
    for (const m of baseline.measurements) {
      console.log(`  ${m.wordCount.toLocaleString().padStart(6)} words (${m.style.padStart(5)}) : ${m.avgTimeMs.toString().padStart(8)}ms avg | ${m.wordsPerSecond.toString().padStart(6)} words/s`)
    }
    if (baseline.memoryLeak.memoryStartMB) {
      console.log(`  Memory leak test  : ${baseline.memoryLeak.growthMB}MB growth (${baseline.memoryLeak.growthPercent}%) — ${baseline.memoryLeak.passed ? 'PASS' : 'FAIL'}`)
    }
    if (baseline.bundle) {
      console.log(`  Bundle size       : ${baseline.bundle.totalSizeKB}KB total | ${baseline.bundle.mainChunkKB}KB main | ${baseline.bundle.onnxChunkKB}KB ONNX | ${baseline.bundle.chunkCount} chunks`)
    }

    expect(existsSync(outPath)).toBe(true)
  })
})