/**
 * Innovation Center Types — Phase 14
 */

export interface ResearchNote {
  id: string
  title: string
  content: string
  createdAt: string
  updatedAt: string
  tags: string[]
  status: 'draft' | 'in-progress' | 'completed' | 'archived'
  relatedMetrics?: string[]
  relatedPapers?: string[]
}

export interface BenchmarkRun {
  id: string
  timestamp: string
  version: string
  commit?: string
  results: BenchmarkMetricResult[]
  summary: {
    humanAvgScore: number
    aiAvgScore: number
    separation: number
    totalTests: number
    passed: number
    failed: number
  }
}

export interface BenchmarkMetricResult {
  corpusId: string
  source: string
  score: number
  classification: string
  delta?: number
}

export interface FeatureFlag {
  id: string
  name: string
  description: string
  enabled: boolean
  environments: ('dev' | 'staging' | 'production')[]
  metricsToMonitor: string[]
  createdAt: string
  lastToggledAt?: string
  rolloutPercent: number
}

export interface Experiment {
  id: string
  name: string
  hypothesis: string
  featureFlags: string[]
  startDate: string
  endDate?: string
  status: 'planned' | 'running' | 'completed' | 'cancelled'
  metrics: ExperimentMetric[]
  results?: ExperimentResult
  notes?: string
}

export interface ExperimentMetric {
  metricId: string
  label: string
  baseline: number
  target: number
  actual?: number
}

export interface ExperimentResult {
  conclusion: 'positive' | 'neutral' | 'negative'
  summary: string
  metricResults: { metricId: string; before: number; after: number; change: number }[]
  recommendation: string
}

export interface InnovationRoadmapItem {
  id: string
  title: string
  description: string
  status: 'planned' | 'in-progress' | 'completed' | 'deferred'
  priority: 'high' | 'medium' | 'low'
  milestone: string
  estimatedSprint: number
  actualSprint?: number
  dependencies: string[]
  tags: string[]
}