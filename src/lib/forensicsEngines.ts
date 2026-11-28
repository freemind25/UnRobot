/**
 * Forensics Engines — Phase 7-8
 *
 * Sentence Timeline, Evidence Graph, Detection Simulation.
 */

import type { AnalysisDetail, AIAnalysisResult } from './textAnalysis'
import type {
  SentenceTimelineEntry, EvidenceGraph, EvidenceNode, EvidenceEdge,
  DetectionSimulationResult, DetectionAxis, DetectionAxisId, DetectionObservation,
  HumanizationHeatmap, HeatmapEntry,
} from './forensicsV2'
import { splitSentences } from './utils'

// ── Sentence Timeline ────────────────────────────────────────────

/** Build per-sentence timeline from analysis result. */
export function buildSentenceTimeline(text: string, result: AIAnalysisResult): SentenceTimelineEntry[] {
  const sentences = splitSentences(text)
  const entries: SentenceTimelineEntry[] = []
  let offset = 0

  for (let i = 0; i < sentences.length; i++) {
    const s = sentences[i]
    const startOffset = text.indexOf(s, offset)
    const endOffset = startOffset + s.length
    offset = endOffset

    // Count patterns that overlap with this sentence
    const relevantDetails = result.details.filter(d => {
      if (!d.issue) return false
      if (d.location) {
        try {
          const loc = JSON.parse(d.location) as {start:number;end:number}
          if (loc.start >= startOffset && loc.start < endOffset) return true
        } catch { /* not JSON */ }
      }
      if (d.sentenceId !== undefined) return d.sentenceId === i
      // Fallback: check if examples contain parts of this sentence
      return d.examples?.some(ex => s.toLowerCase().includes(ex.toLowerCase().slice(0, 20)))
    })

    const patternCount = relevantDetails.length
    const avgConfidence = patternCount > 0
      ? relevantDetails.reduce((sum, d) => sum + (d.confidence ?? 0), 0) / patternCount
      : 0
    const aiScore = Math.min(100, Math.round(avgConfidence * 100))

    const status: SentenceTimelineEntry['status'] =
      aiScore >= 70 ? 'flagged' : aiScore >= 40 ? 'suspicious' : 'clean'

    entries.push({
      sentenceId: i,
      text: s,
      aiScore,
      startOffset,
      endOffset,
      wordCount: s.split(/\s+/).filter(Boolean).length,
      patternCount,
      details: relevantDetails,
      status,
    })
  }

  return entries
}

// ── Evidence Graph ───────────────────────────────────────────────

/** Build a correlation graph from triggered details. */
export function buildEvidenceGraph(result: AIAnalysisResult): EvidenceGraph {
  const triggered = result.details.filter(d => d.issue)
  const nodes: EvidenceNode[] = []
  const edges: EvidenceEdge[] = []

  // Create nodes from unique metric IDs
  const seenMetrics = new Set<string>()
  for (const d of triggered) {
    const metricId = d.metricId ?? 'unknown'
    if (!seenMetrics.has(metricId)) {
      seenMetrics.add(metricId)
      nodes.push({
        id: `metric-${metricId}`,
        type: 'metric',
        label: d.category,
        metricId,
        score: d.confidence,
        severity: d.impact === 'high' ? 'high' : d.impact === 'medium' ? 'medium' : 'low',
        sentenceIds: d.sentenceId !== undefined ? [d.sentenceId] : [],
      })
    }
  }

  // Create edges: correlate metrics that share sentence IDs
  const nodeArray = [...nodes]
  for (let i = 0; i < nodeArray.length; i++) {
    for (let j = i + 1; j < nodeArray.length; j++) {
      const shared = nodeArray[i].sentenceIds.filter(id => nodeArray[j].sentenceIds.includes(id))
      if (shared.length > 0) {
        edges.push({
          source: nodeArray[i].id,
          target: nodeArray[j].id,
          weight: Math.min(1, shared.length * 0.3),
          type: 'correlates',
        })
      }
    }
  }

  return { nodes, edges }
}

// ── Detection Simulation (4 axes) ───────────────────────────────

function buildStatisticalAxis(result: AIAnalysisResult): DetectionObservation[] {
  const obs: DetectionObservation[] = []
  if (result.burstinessScore > 50) {
    obs.push({ finding: 'Régularité anormale des longueurs de phrases', severity: result.burstinessScore > 70 ? 'alert' : 'warning' })
  }
  if (result.entropyScore > 50) {
    obs.push({ finding: 'Distribution lexicale trop prévisible', severity: 'warning' })
  }
  if (result.compressionRatioScore > 50) {
    obs.push({ finding: 'Compressibilité inhabituelle du texte', severity: 'info' })
  }
  if (obs.length === 0) obs.push({ finding: 'Aucune anomalie statistique détectée', severity: 'info' })
  return obs
}

function buildStyleAxis(result: AIAnalysisResult): DetectionObservation[] {
  const obs: DetectionObservation[] = []
  if (result.perfectionScore > 50) {
    obs.push({ finding: 'Symétrie et équilibre excessifs dans la structure', severity: 'warning' })
  }
  if (result.styleScore > 50) {
    obs.push({ finding: 'Style d\'écriture générique et impersonnel', severity: 'warning' })
  }
  if (result.depthScore > 50) {
    obs.push({ finding: 'Manque de spécificité et de détails concrets', severity: 'info' })
  }
  if (obs.length === 0) obs.push({ finding: 'Style cohérent avec une écriture humaine', severity: 'info' })
  return obs
}

function buildRhythmAxis(result: AIAnalysisResult): DetectionObservation[] {
  const obs: DetectionObservation[] = []
  if (result.transitionScore > 50) {
    obs.push({ finding: 'Surutilisation de connecteurs logiques', severity: result.transitionScore > 70 ? 'alert' : 'warning' })
  }
  if (result.paragraphBalanceScore > 50) {
    obs.push({ finding: 'Équilibre trop parfait entre les paragraphes', severity: 'info' })
  }
  if (result.structureScore > 50) {
    obs.push({ finding: 'Structure paragraphique trop régulière', severity: 'warning' })
  }
  if (obs.length === 0) obs.push({ finding: 'Rythme naturel', severity: 'info' })
  return obs
}

function buildLexicalAxis(result: AIAnalysisResult): DetectionObservation[] {
  const obs: DetectionObservation[] = []
  if (result.vocabularyScore > 50) {
    obs.push({ finding: 'Pauvreté lexicale inhabituelle', severity: 'warning' })
  }
  if (result.semanticRepetitionScore > 50) {
    obs.push({ finding: 'Répétition sémantique entre phrases consécutives', severity: 'alert' })
  }
  if (result.paraphraseScore > 50) {
    obs.push({ finding: 'Tours paraphrasés typiques des réécritures IA', severity: 'warning' })
  }
  if (obs.length === 0) obs.push({ finding: 'Diversité lexicale satisfaisante', severity: 'info' })
  return obs
}

function assessAxis(observations: DetectionObservation[]): 'natural' | 'ambiguous' | 'suspicious' {
  const hasAlert = observations.some(o => o.severity === 'alert')
  const hasWarning = observations.some(o => o.severity === 'warning')
  if (hasAlert) return 'suspicious'
  if (hasWarning) return 'ambiguous'
  return 'natural'
}

/** Run 4-axis detection simulation (no global score). */
export function runDetectionSimulation(result: AIAnalysisResult): DetectionSimulationResult {
  const axisBuilders: [DetectionAxisId, string, string, string, (r: AIAnalysisResult) => DetectionObservation[]][] = [
    ['statistical', 'Statistical', 'Statistique', 'Analyse des distributions statistiques du texte', buildStatisticalAxis],
    ['style', 'Style', 'Style', 'Examen du style et de la voix auteur', buildStyleAxis],
    ['rhythm', 'Rhythm', 'Rythme', 'Étude du rythme et de la structure textuelle', buildRhythmAxis],
    ['lexical', 'Lexical', 'Lexical', 'Analyse du vocabulaire et de la richesse lexicale', buildLexicalAxis],
  ]

  const axes: DetectionAxis[] = axisBuilders.map(([id, label, labelFr, description, builder]) => {
    const observations = builder(result)
    return { id, label, labelFr, description, observations, assessment: assessAxis(observations) }
  })

  return { timestamp: new Date().toISOString(), axes }
}

// ── Humanization Heatmap ───────────────────────────────────────

/** Build heatmap from timeline entries. */
export function buildHumanizationHeatmap(timeline: SentenceTimelineEntry[]): HumanizationHeatmap {
  const entries: HeatmapEntry[] = timeline.map(t => ({
    sentenceId: t.sentenceId,
    text: t.text,
    humanizationLevel: 100 - t.aiScore,
    transformationCount: t.patternCount,
    transformationTypes: t.details.map(d => d.category),
  }))

  const avg = entries.length > 0
    ? Math.round(entries.reduce((s, e) => s + e.humanizationLevel, 0) / entries.length)
    : 100

  return {
    entries,
    averageLevel: avg,
    colorScale: { min: 0, max: 100 },
  }
}