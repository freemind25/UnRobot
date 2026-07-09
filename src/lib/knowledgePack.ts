/**
 * Knowledge Pack Types — Phase 10-11
 */

export interface KnowledgePackManifest {
  name: string
  version: string
  date: string
  description: string
  checksum: string
  minCompatibleVersion: string
  sizeBytes: number
  contents: KnowledgePackContents
}

export interface KnowledgePackContents {
  metricsCount: number
  rulesCount: number
  detectorsCount: number
  thresholdsCount: number
  datasetsCount: number
  papersCount: number
  recommendationsCount: number
}

export interface KnowledgeMetrics {
  [metricId: string]: { id: string; label: string; weight: number; thresholds?: Record<string, number>; params?: Record<string, number | string | boolean> }
}

export interface KnowledgeThresholds { [metricId: string]: Record<string, number> }

export interface KnowledgeRules {
  [ruleId: string]: { metricId: string; category: string; conditionType: 'score' | 'dataAbove' | 'dataBelow'; minScore: number; severity: 'low' | 'medium' | 'high'; issue: string; suggestions: string[]; examplesDataKey?: string; conditionField?: string; highThreshold?: number; maxExamples?: number }
}

export interface KnowledgeDetectors {
  [detectorId: string]: { id: string; label: string; type: 'statistical' | 'pattern' | 'ml'; weight: number; params?: Record<string, number | string | boolean> }
}

export interface KnowledgeDatasets {
  [datasetId: string]: { id: string; label: string; size: number; language: string; type: 'ai' | 'human' | 'mixed'; source?: string }
}

export interface KnowledgePapers {
  [paperId: string]: { id: string; title: string; authors: string[]; year: number; url?: string; doi?: string; relevance: string }
}

export interface KnowledgeRecommendations { [ruleId: string]: string[] }

export interface KnowledgeMigration {
  fromVersion: string
  toVersion: string
  steps: MigrationStep[]
}

export interface MigrationStep {
  type: 'add_metric' | 'remove_metric' | 'update_threshold' | 'add_rule' | 'remove_rule' | 'rename_metric'
  targetId: string
  description: string
  oldValue?: string | number
  newValue?: string | number
}

export interface KnowledgeVersion {
  version: string
  date: string
  manifest: KnowledgePackManifest
  isActive: boolean
}

export interface KnowledgeUpdateReport {
  fromVersion: string
  toVersion: string
  date: string
  changes: KnowledgePackContents
  migration: KnowledgeMigration
  benchmarkResults?: { passed: boolean; scoreChanges: { metricId: string; before: number; after: number }[] }
}

export interface ImportResult {
  success: boolean
  version: string
  report: KnowledgeUpdateReport
  canRollback: boolean
  previousVersion?: string
}

export interface ExportOptions {
  includeBenchmarks: boolean
  includeMigrations: boolean
}

export interface RollbackResult {
  success: boolean
  fromVersion: string
  toVersion: string
  changes: KnowledgePackContents
}

export interface KnowledgePackBundle {
  manifest: KnowledgePackManifest
  metrics: KnowledgeMetrics
  thresholds: KnowledgeThresholds
  rules: KnowledgeRules
  detectors: KnowledgeDetectors
  datasets: KnowledgeDatasets
  papers: KnowledgePapers
  recommendations: KnowledgeRecommendations
  migration: KnowledgeMigration
}