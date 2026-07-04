/**
 * Diff Engine — Phase 6
 *
 * Computes a unified diff between original and humanized text.
 */

import type { DiffSegment, BeforeAfterComparison, StylePreservationMetrics } from './humanizationV2'

/** Simple word-level diff producing DiffSegments. */
export function computeDiff(original: string, humanized: string): DiffSegment[] {
  const origWords = original.split(/(\s+)/)
  const humWords = humanized.split(/(\s+)/)

  // LCS-based diff on word tokens
  const segments: DiffSegment[] = []
  let origIdx = 0
  let humIdx = 0
  let offset = 0

  while (origIdx < origWords.length || humIdx < humWords.length) {
    const ow = origWords[origIdx] ?? ''
    const hw = humWords[humIdx] ?? ''

    if (ow === hw) {
      // Equal
      const start = offset
      offset += ow.length
      segments.push({ type: 'equal', original: ow, startOffset: start, endOffset: offset })
      origIdx++
      humIdx++
    } else if (ow && hw) {
      // Replace
      const start = offset
      segments.push({ type: 'replace', original: ow, replacement: hw, startOffset: start, endOffset: start + hw.length })
      offset += hw.length
      origIdx++
      humIdx++
    } else if (ow) {
      // Delete
      segments.push({ type: 'delete', original: ow, startOffset: offset, endOffset: offset })
      origIdx++
    } else {
      // Insert
      segments.push({ type: 'insert', replacement: hw, startOffset: offset, endOffset: offset + hw.length })
      offset += hw.length
      humIdx++
    }
  }

  return segments
}

/** Split text into sentences for stats. */
function splitSentences(text: string): string[] {
  return text.split(/[.!?]+/).map(s => s.trim()).filter(Boolean)
}

/** Count unique words (TTR approximation). */
function vocabularyDiversity(text: string): number {
  const words = text.toLowerCase().match(/\b[\wàâäéèêëîïôöùûüç]+\b/gi) || []
  if (words.length === 0) return 0
  return new Set(words).size / words.length
}

/** Formality indicators: contractions, colloquial markers, formal connectors. */
const FORMAL_MARKERS = [
  /\ben\s+effet\b/gi, /\bcependant\b/gi, /\bpar\s+conséquent\b/gi,
  /\ben\s+outre\b/gi, /\bpar\s+ailleurs\b/gi, /\bnel\s+(?:pas|point)\b/gi,
  /\bainsi\s+que\b/gi, /\bsous\s+réserve\s+de\b/gi, /\bconformément\b/gi,
  /\bnotamment\b/gi, /\bs'agissant\s+de\b/gi, /\bau\s+terme\s+de\b/gi,
]

const INFORMAL_MARKERS = [
  /\b(?:c'est|c'\s*est|j'ai|j'\s*ai|tu\s+as|on\s+est)\b/gi,
  /\b(?:super|génial|cool|ouais|bon\b)\b/gi,
  /\b(?:pas\s+mal|vraiment|du\s+coup)\b/gi,
  /\b(?:quoi\s*$|!\s*$)/gm,
]

/** Compute a 0-1 tone/formality score (higher = more formal). */
function computeToneScore(text: string): number {
  let formal = 0
  let informal = 0
  for (const re of FORMAL_MARKERS) {
    const m = text.match(re)
    if (m) formal += m.length
  }
  for (const re of INFORMAL_MARKERS) {
    const m = text.match(re)
    if (m) informal += m.length
  }
  const sentences = text.split(/[.!?]+/).filter(Boolean).length || 1
  const raw = 0.5 + (formal - informal) / (sentences * 2)
  return Math.max(0, Math.min(1, raw))
}

/** Jaccard similarity on content-word sets (nouns/adjectives/verbs). */
function computeIntentPreservation(original: string, humanized: string): number {
  const contentRe = /\b[\wàâäéèêëîïôöùûüç]{4,}\b/gi
  const origWords = new Set((original.match(contentRe) || []).map(w => w.toLowerCase()))
  const humWords = new Set((humanized.match(contentRe) || []).map(w => w.toLowerCase()))
  if (origWords.size === 0) return 1
  let intersection = 0
  for (const w of origWords) {
    if (humWords.has(w)) intersection++
  }
  return intersection / origWords.size
}

/** Meaning preservation via compression ratio similarity + word overlap. */
function computeMeaningPreservation(original: string, humanized: string): number {
  const origWords = original.split(/\s+/).filter(Boolean)
  const humWords = humanized.split(/\s+/).filter(Boolean)
  if (origWords.length === 0) return 1

  // Compression ratio stability: if lengths diverge too much, meaning may be lost
  const lengthRatio = Math.min(origWords.length, humWords.length) / Math.max(origWords.length, humWords.length)

  // Bigram overlap (captures word order / structure preservation)
  const origBigrams = new Set<string>()
  const humBigrams = new Set<string>()
  for (let i = 0; i < origWords.length - 1; i++) {
    origBigrams.add((origWords[i] + ' ' + origWords[i + 1]).toLowerCase())
  }
  for (let i = 0; i < humWords.length - 1; i++) {
    humBigrams.add((humWords[i] + ' ' + humWords[i + 1]).toLowerCase())
  }
  let bigramOverlap = 0
  for (const bg of origBigrams) {
    if (humBigrams.has(bg)) bigramOverlap++
  }
  const bigramScore = origBigrams.size > 0 ? bigramOverlap / origBigrams.size : 1

  return 0.4 * lengthRatio + 0.6 * bigramScore
}

/** Full before/after comparison. */
export function compareBeforeAfter(original: string, humanized: string): BeforeAfterComparison {
  const diffs = computeDiff(original, humanized)
  const sentences = splitSentences(original)

  let wordsModified = 0
  const touchedSentences = new Set<number>()

  for (const seg of diffs) {
    if (seg.type === 'replace' || seg.type === 'insert' || seg.type === 'delete') {
      wordsModified++
      // Find which sentence this offset belongs to
      let charCount = 0
      for (let i = 0; i < sentences.length; i++) {
        if (seg.startOffset >= charCount && seg.startOffset < charCount + sentences[i].length + 1) {
          touchedSentences.add(i)
          break
        }
        charCount += sentences[i].length + 1
      }
    }
  }

  const totalWords = original.split(/\s+/).filter(Boolean).length
  const modificationPercent = totalWords > 0 ? Math.round((wordsModified / totalWords) * 100) : 0

  const vocBefore = vocabularyDiversity(original)
  const vocAfter = vocabularyDiversity(humanized)

  const toneBefore = computeToneScore(original)
  const toneAfter = computeToneScore(humanized)
  const intentPreservation = computeIntentPreservation(original, humanized)
  const meaningPreservation = computeMeaningPreservation(original, humanized)

  const stylePreservation: StylePreservationMetrics = {
    vocabularyBefore: Math.round(vocBefore * 100),
    vocabularyAfter: Math.round(vocAfter * 100),
    toneBefore: Math.round(toneBefore * 100),
    toneAfter: Math.round(toneAfter * 100),
    intentPreservation: Math.round(intentPreservation * 100) / 100,
    meaningPreservation: Math.round(meaningPreservation * 100) / 100,
  }

  return {
    originalText: original,
    humanizedText: humanized,
    diffs,
    stats: {
      wordsModified,
      sentencesTouched: touchedSentences.size,
      totalSentences: sentences.length,
      modificationPercent,
    },
    stylePreservation,
  }
}