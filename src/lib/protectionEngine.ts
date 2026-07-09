/**
 * Protection Engine — Phase 6
 *
 * Protects keywords, citations, and domain terminology from humanization.
 */

import { TERMINOLOGY_DOMAINS, type ProtectionConfig, type TerminologyDomain } from './humanizationV2'

/** Default protection configuration. */
export const DEFAULT_PROTECTION: ProtectionConfig = {
  protectedKeywords: [],
  protectCitations: true,
  protectReferences: true,
  protectedDomains: [],
}

/** Find all protected ranges in a text. */
export interface ProtectedRange {
  start: number
  end: number
  text: string
  reason: string
}

/** Scan text for all protected ranges. */
export function findProtectedRanges(text: string, config: ProtectionConfig): ProtectedRange[] {
  const ranges: ProtectedRange[] = []

  // 1. Keywords
  for (const kw of config.protectedKeywords) {
    const idx = text.toLowerCase().indexOf(kw.toLowerCase())
    if (idx >= 0) {
      ranges.push({ start: idx, end: idx + kw.length, text: kw, reason: 'keyword' })
    }
  }

  // 2. Citations (text between "quotes")
  if (config.protectCitations) {
    const quoteRe = /"([^"]+)"|\u00AB([^»]+)\u00BB|\u201C([^\u201D]+)\u201D/g
    let m: RegExpExecArray | null
    while ((m = quoteRe.exec(text)) !== null) {
      const content = m[1] ?? m[2] ?? m[3] ?? ''
      ranges.push({ start: m.index, end: m.index + m[0].length, text: m[0], reason: 'citation' })
    }
  }

  // 3. Terminology domains
  for (const domain of config.protectedDomains) {
    const cfg = TERMINOLOGY_DOMAINS[domain]
    if (!cfg) continue
    for (const re of cfg.patterns) {
      re.lastIndex = 0
      let m: RegExpExecArray | null
      while ((m = re.exec(text)) !== null) {
        ranges.push({ start: m.index, end: m.index + m[0].length, text: m[0], reason: `terminology:${domain}` })
      }
    }
  }

  // 4. Sort by position, merge overlaps
  ranges.sort((a, b) => a.start - b.start)
  const merged: ProtectedRange[] = []
  for (const r of ranges) {
    if (merged.length > 0 && r.start < merged[merged.length - 1].end) {
      merged[merged.length - 1].end = Math.max(merged[merged.length - 1].end, r.end)
      merged[merged.length - 1].reason += `,${r.reason}`
    } else {
      merged.push({ ...r })
    }
  }

  return merged
}

/** Check if a character offset falls within a protected range. */
export function isProtected(offset: number, ranges: ProtectedRange[]): boolean {
  return ranges.some(r => offset >= r.start && offset < r.end)
}