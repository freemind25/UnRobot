/**
 * Innovation Center — Phase 14
 *
 * Internal page for research, benchmarks, experiments, feature flags.
 * Uses localStorage for persistence.
 */

import type { ResearchNote, FeatureFlag, Experiment, InnovationRoadmapItem, BenchmarkRun } from './innovationCenter'
import { analyzeText } from './textAnalysis'
import type { AIAnalysisResult } from './textAnalysis'

const RESEARCH_KEY = 'unrobot-research-notes'
const FLAGS_KEY = 'unrobot-feature-flags'
const BENCHMARKS_KEY = 'unrobot-benchmark-runs'
const EXPERIMENTS_KEY = 'unrobot-experiments'
const RESEARCH_SESSION_KEY = 'unrobot-research-session'

function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch { return fallback }
}

function saveJSON<T>(key: string, data: T): void {
  localStorage.setItem(key, JSON.stringify(data))
}

// ── Research Notes ─────────────────────────────────────────────────

export function getResearchNotes(): ResearchNote[] {
  return loadJSON<ResearchNote[]>(RESEARCH_KEY, [])
}

export function saveResearchNote(note: ResearchNote): void {
  const notes = getResearchNotes()
  const idx = notes.findIndex(n => n.id === note.id)
  if (idx >= 0) notes[idx] = note
  else notes.unshift(note)
  saveJSON(RESEARCH_KEY, notes)
}

export function deleteResearchNote(id: string): void {
  const notes = getResearchNotes().filter(n => n.id !== id)
  saveJSON(RESEARCH_KEY, notes)
}

// ── Feature Flags ──────────────────────────────────────────────────

const DEFAULT_FLAGS: FeatureFlag[] = [
  { id: 'forensics-v2', name: 'Forensics V2', description: 'Nouveaux moteurs forensiques (timeline, graph, simulation)', enabled: true, environments: ['dev', 'staging', 'production'], metricsToMonitor: ['forensicsScore'], createdAt: new Date().toISOString(), rolloutPercent: 100 },
  { id: 'humanization-modes', name: 'Modes d\'humanisation', description: 'Sélecteur de 7 modes stylistiques', enabled: true, environments: ['dev', 'staging'], metricsToMonitor: ['humanizationScore'], createdAt: new Date().toISOString(), rolloutPercent: 50 },
  { id: 'knowledge-packs', name: 'Knowledge Packs', description: 'Système de mise à jour par packs versionnés', enabled: false, environments: ['dev'], metricsToMonitor: [], createdAt: new Date().toISOString(), rolloutPercent: 0 },
  { id: 'rrf-fusion', name: 'RRF Fusion (expérimental)', description: 'Utilise Reciprocal Rank Fusion au lieu de la somme pondérée pour le score composite.', enabled: false, environments: ['dev'], metricsToMonitor: [], createdAt: new Date().toISOString(), rolloutPercent: 0 },
]

export function getFeatureFlags(): FeatureFlag[] {
  return loadJSON<FeatureFlag[]>(FLAGS_KEY, DEFAULT_FLAGS)
}

export function toggleFeatureFlag(id: string): FeatureFlag[] {
  const flags = getFeatureFlags()
  const flag = flags.find(f => f.id === id)
  if (flag) {
    flag.enabled = !flag.enabled
    flag.lastToggledAt = new Date().toISOString()
  }
  saveJSON(FLAGS_KEY, flags)
  return flags
}

export function isFeatureEnabled(id: string): boolean {
  return getFeatureFlags().find(f => f.id === id)?.enabled ?? false
}

// ── Innovation Roadmap ─────────────────────────────────────────────

export function getInnovationRoadmap(): InnovationRoadmapItem[] {
  return [
    { id: 'ir-1', title: 'Forensics V2 UI', description: 'Intégrer les moteurs forensiques dans la page Forensics', status: 'in-progress', priority: 'high', milestone: 'M3', estimatedSprint: 9, dependencies: [], tags: ['forensics', 'ui'] },
    { id: 'ir-2', title: 'Humanization Before/After', description: 'UI de comparaison avant/après avec diff coloré', status: 'planned', priority: 'medium', milestone: 'M3', estimatedSprint: 10, dependencies: ['ir-1'], tags: ['humanization', 'ui'] },
    { id: 'ir-3', title: 'Knowledge Update UI', description: 'Bouton et workflow de mise à jour des Knowledge Packs', status: 'planned', priority: 'medium', milestone: 'M4', estimatedSprint: 13, dependencies: [], tags: ['knowledge', 'ui'] },
    { id: 'ir-4', title: 'Full Benchmark Pipeline', description: 'Pipeline de régression automatisé sur 9 sources', status: 'planned', priority: 'medium', milestone: 'M4', estimatedSprint: 14, dependencies: [], tags: ['benchmark', 'ci'] },
    { id: 'ir-5', title: 'WCAG 2.1 AA Compliance', description: 'Corriger les 2 combos de contraste restants + focus visible', status: 'planned', priority: 'low', milestone: 'M4', estimatedSprint: 15, dependencies: [], tags: ['accessibility'] },
  ]
}

// ── Benchmarks ───────────────────────────────────────────────────

export function getBenchmarkRuns(): BenchmarkRun[] {
  return loadJSON<BenchmarkRun[]>(BENCHMARKS_KEY, [])
}

export function saveBenchmarkRun(run: BenchmarkRun): void {
  const runs = getBenchmarkRuns()
  runs.unshift(run)
  if (runs.length > 50) runs.length = 50
  saveJSON(BENCHMARKS_KEY, runs)
}

// ── Experiments ──────────────────────────────────────────────────

export function getExperiments(): Experiment[] {
  return loadJSON<Experiment[]>(EXPERIMENTS_KEY, [])
}

export function saveExperiment(exp: Experiment): void {
  const exps = getExperiments()
  const idx = exps.findIndex(e => e.id === exp.id)
  if (idx >= 0) exps[idx] = exp
  else exps.unshift(exp)
  saveJSON(EXPERIMENTS_KEY, exps)
}

export function deleteExperiment(id: string): void {
  const exps = getExperiments().filter(e => e.id !== id)
  saveJSON(EXPERIMENTS_KEY, exps)
}

// ── Research Session (comparative analysis) ─────────────────────

interface ResearchAnalysis {
  id: string;
  label: string;
  text: string;
  timestamp: string;
  result: AIAnalysisResult;
}

interface ResearchSession {
  analyses: ResearchAnalysis[];
  comparisonIds: string[] | null;
}

let inMemorySession: ResearchSession | null = null

function loadResearchSession(): ResearchSession {
  if (inMemorySession) return inMemorySession
  try {
    const raw = localStorage.getItem(RESEARCH_SESSION_KEY)
    if (raw) {
      inMemorySession = JSON.parse(raw)
      return inMemorySession!
    }
  } catch { /* localStorage unavailable */ }
  inMemorySession = { analyses: [], comparisonIds: null }
  return inMemorySession
}

function saveResearchSession(session: ResearchSession): void {
  inMemorySession = session
  try {
    localStorage.setItem(RESEARCH_SESSION_KEY, JSON.stringify(session))
  } catch { /* localStorage unavailable */ }
}

let researchCounter = 0

export function getResearchSession(): ResearchSession {
  return loadResearchSession()
}

export function addResearchAnalysis(label: string, text: string): AIAnalysisResult {
  const session = loadResearchSession()
  researchCounter++
  const id = `research-${researchCounter}`
  const result = analyzeText(text)
  session.analyses.push({
    id,
    label,
    text,
    timestamp: new Date().toISOString(),
    result,
  })
  saveResearchSession(session)
  return result
}

export function removeResearchAnalysis(id: string): void {
  const session = loadResearchSession()
  session.analyses = session.analyses.filter(a => a.id !== id)
  // Clear comparison if the removed analysis was part of it
  if (session.comparisonIds && session.comparisonIds.includes(id)) {
    session.comparisonIds = null
  }
  saveResearchSession(session)
}

export function setComparison(ids: string[] | null): void {
  const session = loadResearchSession()
  session.comparisonIds = ids
  saveResearchSession(session)
}

export function clearResearchSession(): void {
  inMemorySession = { analyses: [], comparisonIds: null }
  try {
    localStorage.setItem(RESEARCH_SESSION_KEY, JSON.stringify(inMemorySession))
  } catch { /* localStorage unavailable */ }
}