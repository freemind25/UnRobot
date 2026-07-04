/**
 * Analysis Result Cache — LRU with TTL.
 * Sprint Performance: avoid re-analyzing identical text.
 */

import type { AIAnalysisResult } from './textAnalysis'

interface CacheEntry {
  hash: number
  result: AIAnalysisResult
  ts: number
}

const MAX_SIZE = 10
const TTL_MS = 5 * 60 * 1000

function hashText(text: string): number {
  let h = 0
  for (let i = 0; i < text.length; i++) {
    h = ((h << 5) - h + text.charCodeAt(i)) | 0
  }
  return h >>> 0
}

class AnalysisCache {
  private entries: CacheEntry[] = []

  get(text: string): AIAnalysisResult | null {
    const h = hashText(text)
    const now = Date.now()
    const idx = this.entries.findIndex(e => e.hash === h)
    if (idx === -1) return null
    const entry = this.entries[idx]
    if (now - entry.ts > TTL_MS) {
      this.entries.splice(idx, 1)
      return null
    }
    // Move to front (most recently used)
    this.entries.splice(idx, 1)
    this.entries.unshift(entry)
    return entry.result
  }

  set(text: string, result: AIAnalysisResult): void {
    const h = hashText(text)
    // Remove existing entry with same hash
    this.entries = this.entries.filter(e => e.hash !== h)
    this.entries.unshift({ hash: h, result, ts: Date.now() })
    if (this.entries.length > MAX_SIZE) {
      this.entries.length = MAX_SIZE
    }
  }

  clear(): void {
    this.entries = []
  }

  size(): number {
    return this.entries.length
  }
}

export const analysisCache = new AnalysisCache()