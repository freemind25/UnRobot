/**
 * Sentence Inspector — Per-sentence deep inspection module.
 *
 * Computes detailed metrics, triggered patterns, and actionable suggestions
 * for a single sentence from the timeline.
 */
// @ts-nocheck

//

import type { SentenceTimelineEntry } from './forensicsV2'
import type { AIAnalysisResult } from './textAnalysis'

/* ── Connector / First-Person Lists ─────────────────────────────── */

const FR_CONNECTORS = [
  "en effet", "cependant", "de plus", "par ailleurs", "en outre",
  "par conséquent", "néanmoins", "toutefois", "enfin", "ensuite",
  "d'une part", "d'autre part", "donc", "car", "mais", "ou", "et",
  "puisque", "ainsi", "c'est-à-dire", "en revanche", "par contre",
  "du coup", "en fait", "autrement dit", "tout d'abord", "en premier lieu",
]

const EN_CONNECTORS = [
  "however", "moreover", "furthermore", "therefore", "consequently",
  "nevertheless", "nonetheless", "in addition", "on the other hand",
  "in contrast", "as a result", "for instance", "for example",
  "in other words", "that is to say", "first of all", "in conclusion",
  "meanwhile", "subsequently", "accordingly",
  "in particular", "specifically", "namely", "hence", "thus",
]

const FIRST_PERSON_FR = [
  "je", "j'", "nous", "me", "m'", "mon", "ma", "mes",
  "notre", "nos", "moi",
]

const FIRST_PERSON_EN = [
  "i", "me", "my", "mine", "myself", "we", "us", "our", "ours", "ourselves",
]

const ADVERB_ENDINGS = ["ment", "ly"]

/* ── Types ──────────────────────────────────────────────────────── */

export interface SentenceInspectionMetrics {
  wordCount: number
  avgWordLength: number
  vocabularyDensity: number       // unique words / total words
  connectorCount: number          // FR+EN connectors found
  firstPersonCount: number        // je, nous, I, we, etc.
  punctuationCount: number
  hasQuestion: boolean
  hasExclamation: boolean
  hasSemicolon: boolean
  startsWithConnector: boolean
  endsWithAdverb: boolean
}

export interface TriggeredPattern {
  category: string
  issue: string
  severity: 'low' | 'medium' | 'high'
  confidence: number
  recommendation: string
}

export interface SentenceInspection {
  sentence: SentenceTimelineEntry
  metrics: SentenceInspectionMetrics
  triggeredPatterns: TriggeredPattern[]
  suggestions: string[]
}

/* ── Helpers ────────────────────────────────────────────────────── */

function extractWords(text: string): string[] {
  return text.toLowerCase().match(/\b[\wàâäéèêëîïôöùûüçÀÂÄÉÈÊËÎÏÔÖÙÛÜÇ']+\b/g) || []
}

function countConnectors(text: string): number {
  const lower = text.toLowerCase().trim()
  const allConnectors = [...FR_CONNECTORS, ...EN_CONNECTORS]
  let count = 0
  for (const conn of allConnectors) {
    // Multi-word connectors need a looser match
    if (conn.includes(' ')) {
      const escaped = conn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const re = new RegExp(escaped, 'gi')
      const matches = lower.match(re)
      if (matches) count += matches.length
    } else {
      const escaped = conn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const re = new RegExp(`(?:^|\\s|[''])${escaped}(?:$|[\\s,.;:!?)])`, 'gi')
      const matches = lower.match(re)
      if (matches) count += matches.length
    }
  }
  return count
}

function startsWithAnyConnector(text: string): boolean {
  const lower = text.toLowerCase().trim()
  const allConnectors = [...FR_CONNECTORS, ...EN_CONNECTORS]
  for (const conn of allConnectors) {
    if (lower.startsWith(conn + ' ') || lower.startsWith(conn + ',')) {
      return true
    }
  }
  return false
}

function countFirstPerson(text: string): number {
  const lower = text.toLowerCase()
  const allFP = [...FIRST_PERSON_FR, ...FIRST_PERSON_EN]
  let count = 0
  for (const fp of allFP) {
    const escaped = fp.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const re = new RegExp(`\\b${escaped}\\b`, 'gi')
    const matches = lower.match(re)
    if (matches) count += matches.length
  }
  return count
}

function endsWithAdverb(text: string): boolean {
  const words = text.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return false
  const last = words[words.length - 1].toLowerCase().replace(/[.,;:!?]+$/, '')
  return ADVERB_ENDINGS.some(suffix => last.endsWith(suffix))
}

function countPunctuation(text: string): number {
  const matches = text.match(/[.,;:!?()[\]{}"'«»\-–—]/g)
  return matches ? matches.length : 0
}

/* ── Suggestion Templates ───────────────────────────────────────── */

const SUGGESTION_TEMPLATES: { trigger: (m: SentenceInspectionMetrics, p: TriggeredPattern[]) => boolean; text: string }[] = [
  {
    trigger: (m) => m.startsWithConnector,
    text: "Remplacer les connecteurs en début de phrase par une construction plus naturelle",
  },
  {
    trigger: (m) => m.connectorCount >= 2,
    text: "Réduire le nombre de connecteurs logiques dans cette phrase",
  },
  {
    trigger: (m) => m.avgWordLength > 6.5,
    text: "Remplacer certains mots longs par des synonymes plus courants",
  },
  {
    trigger: (m) => m.punctuationCount === 0,
    text: "Ajouter de la ponctuation pour améliorer le rythme de la phrase",
  },
  {
    trigger: (m) => m.vocabularyDensity < 0.5 && m.wordCount > 3,
    text: "Diversifier le vocabulaire pour augmenter la densité lexicale",
  },
  {
    trigger: (m) => m.endsWithAdverb,
    text: "Éviter de terminer la phrase par un adverbe, privilégier une autre construction",
  },
  {
    trigger: (m) => m.hasSemicolon,
    text: "Découper la phrase au point-virgule en deux phrases distinctes",
  },
  {
    trigger: (m) => m.firstPersonCount === 0 && m.wordCount > 5,
    text: "Ajouter des marqueurs de première personne pour humaniser le texte",
  },
  {
    trigger: (m) => m.firstPersonCount > 2,
    text: "Réduire la répétition des pronoms de première personne",
  },
  {
    trigger: (m, p) => p.some(pat => pat.severity === 'high' && pat.category === 'perfection'),
    text: "Ajouter des imperfections naturelles et des variations stylistiques",
  },
  {
    trigger: (m, p) => p.some(pat => pat.severity === 'high' && pat.category === 'transition'),
    text: "Remplacer les transitions stéréotypées par des liens plus organiques",
  },
  {
    trigger: (m, p) => p.some(pat => pat.severity === 'high' && pat.category === 'burstiness'),
    text: "Varier la longueur de cette phrase par rapport aux phrases voisines",
  },
  {
    trigger: (m, p) => p.some(pat => pat.severity === 'high' && pat.category === 'vocabulary'),
    text: "Enrichir le vocabulaire avec des termes plus spécifiques et concrets",
  },
  {
    trigger: (m, p) => p.some(pat => pat.severity === 'high' && pat.category === 'voice'),
    text: "Renforcer la voix de l'auteur avec des opinions ou des anecdotes personnelles",
  },
  {
    trigger: (m) => m.wordCount > 25,
    text: "Découper cette phrase trop longue en phrases plus courtes et digestes",
  },
]

/* ── Main Function ──────────────────────────────────────────────── */

export function inspectSentence(
  entry: SentenceTimelineEntry,
  fullAnalysis: AIAnalysisResult,
): SentenceInspection {
  const text = entry.text
  const words = extractWords(text)
  const wordCount = words.length

  // Average word length
  const avgWordLength = wordCount > 0
    ? Math.round((words.reduce((sum, w) => sum + w.replace(/['']/g, '').length, 0) / wordCount) * 100) / 100
    : 0

  // Vocabulary density
  const uniqueWords = new Set(words)
  const vocabularyDensity = wordCount > 0
    ? Math.round((uniqueWords.size / wordCount) * 1000) / 1000
    : 0

  // Connectors
  const connectorCount = countConnectors(text)

  // First person
  const firstPersonCount = countFirstPerson(text)

  // Punctuation
  const punctuationCount = countPunctuation(text)

  // Boolean checks
  const hasQuestion = text.includes('?')
  const hasExclamation = text.includes('!')
  const hasSemicolon = text.includes(';')
  const startsWithConnector = startsWithAnyConnector(text)
  const endsWithAdverbResult = endsWithAdverb(text)

  const metrics: SentenceInspectionMetrics = {
    wordCount,
    avgWordLength,
    vocabularyDensity,
    connectorCount,
    firstPersonCount,
    punctuationCount,
    hasQuestion,
    hasExclamation,
    hasSemicolon,
    startsWithConnector,
    endsWithAdverb: endsWithAdverbResult,
  }

  // Triggered patterns — filter entry.details for high-confidence items
  const triggeredPatterns: TriggeredPattern[] = entry.details
    .filter(d => (d.confidence ?? 0) >= 50)
    .map(d => ({
      category: d.category,
      issue: d.issue,
      severity: d.severity,
      confidence: d.confidence ?? 0,
      recommendation: d.recommendation ?? `Traiter le problème de catégorie ${d.category}`,
    }))
    .sort((a, b) => {
      const severityOrder = { high: 0, medium: 1, low: 2 }
      return severityOrder[a.severity] - severityOrder[b.severity]
    })

  // Generate suggestions
  const suggestions: string[] = []
  for (const tpl of SUGGESTION_TEMPLATES) {
    if (tpl.trigger(metrics, triggeredPatterns) && suggestions.length < 5) {
      suggestions.push(tpl.text)
    }
  }
  // Ensure at least 3 suggestions for flagged/suspicious
  if (suggestions.length < 3 && entry.status !== 'clean') {
    const defaults = [
      "Réécrire la phrase avec des structures syntaxiques différentes",
      "Ajouter un exemple concret ou une anecdote personnelle",
      "Utiliser des expressions idiomatiques ou familières",
      "Varier l'ordre des mots pour briser la régularité",
      "Insérer une digression naturelle ou une aparté",
    ]
    for (const d of defaults) {
      if (suggestions.length < 5 && !suggestions.includes(d)) {
        suggestions.push(d)
      }
    }
  }

  return {
    sentence: entry,
    metrics,
    triggeredPatterns,
    suggestions: suggestions.slice(0, 5),
  }
}