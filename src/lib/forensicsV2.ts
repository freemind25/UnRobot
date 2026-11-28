/**
 * Forensics Lab V2 Types — Phase 7-8
 */

import type { AnalysisDetail } from './textAnalysis'

export interface SentenceTimelineEntry {
  sentenceId: number
  text: string
  aiScore: number
  startOffset: number
  endOffset: number
  wordCount: number
  patternCount: number
  details: AnalysisDetail[]
  status: 'clean' | 'suspicious' | 'flagged'
}

export interface EvidenceNode {
  id: string
  type: 'metric' | 'pattern' | 'forensic' | 'style'
  label: string
  metricId?: string
  score?: number
  severity?: 'low' | 'medium' | 'high' | 'critical'
  sentenceIds: number[]
}

export interface EvidenceEdge {
  source: string
  target: string
  weight: number
  type: 'causes' | 'correlates' | 'supports' | 'contradicts'
}

export interface EvidenceGraph {
  nodes: EvidenceNode[]
  edges: EvidenceEdge[]
}

export interface TransformationStep {
  step: number
  type: 'connector_replacement' | 'sentence_restructure' | 'vocabulary_substitution' | 'pattern_removal' | 'punctuation_change'
  ruleId: string
  before: string
  after: string
  explanation: string
  expectedImpact: string
  status: 'accepted' | 'rejected' | 'pending'
}

export interface TransformationReplay {
  steps: TransformationStep[]
  scoreAfterEachStep: number[]
  originalScore: number
  finalScore: number
}

export interface DetectionSimulationResult {
  timestamp: string
  axes: DetectionAxis[]
}

export interface DetectionAxis {
  id: DetectionAxisId
  label: string
  labelFr: string
  description: string
  observations: DetectionObservation[]
  assessment: 'natural' | 'ambiguous' | 'suspicious'
}

export type DetectionAxisId = 'statistical' | 'style' | 'rhythm' | 'lexical'

export interface DetectionObservation {
  finding: string
  evidence?: string
  sentenceIds?: number[]
  severity: 'info' | 'warning' | 'alert'
}

export interface HeatmapEntry {
  sentenceId: number
  text: string
  humanizationLevel: number
  transformationCount: number
  transformationTypes: string[]
}

export interface HumanizationHeatmap {
  entries: HeatmapEntry[]
  averageLevel: number
  colorScale: { min: number; max: number }
}