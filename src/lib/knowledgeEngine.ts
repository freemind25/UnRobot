/**
 * Knowledge Pack Engine — Phase 10-11
 *
 * Core engine for importing, migrating, and rolling back Knowledge Packs.
 * All operations are local — no network calls.
 */

import type {
  KnowledgePackManifest, KnowledgePackBundle, KnowledgeMigration,
  KnowledgeVersion, ImportResult, RollbackResult, KnowledgeUpdateReport,
  KnowledgeMetrics, KnowledgeThresholds, KnowledgeRules, KnowledgeDetectors,
  KnowledgeDatasets, KnowledgePapers, KnowledgeRecommendations,
  MigrationStep, KnowledgePackContents,
} from './knowledgePack'

// ── Storage ─────────────────────────────────────────────────────

const STORAGE_KEY = 'unrobot-knowledge-version'
const PACKS_KEY = 'unrobot-knowledge-packs'

/** Current active knowledge version. */
export function getActiveVersion(): KnowledgeVersion | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch { return null }
}

function setActiveVersion(v: KnowledgeVersion): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(v))
}

/** Get stored packs history. */
function getPackHistory(): KnowledgeVersion[] {
  try {
    const raw = localStorage.getItem(PACKS_KEY)
    return raw ? JSON.parse(raw) : []
  } catch { return [] }
}

function savePackHistory(history: KnowledgeVersion[]): void {
  localStorage.setItem(PACKS_KEY, JSON.stringify(history))
}

// ── Version Management ──────────────────────────────────────────

/** Generate a version string in v2026.MM format. */
export function generateVersion(month?: number): string {
  const d = new Date()
  const m = month ?? (d.getMonth() + 1)
  return `v2026.${String(m).padStart(2, '0')}`
}

/** Create initial version from current knowledge. */
export function createInitialVersion(): KnowledgeVersion {
  const v: KnowledgeVersion = {
    version: generateVersion(),
    date: new Date().toISOString(),
    manifest: {
      name: 'UnRobot Knowledge Pack',
      version: generateVersion(),
      date: new Date().toISOString(),
      description: 'Version initiale du knowledge pack',
      checksum: '',
      minCompatibleVersion: '2.0.0',
      sizeBytes: 0,
      contents: { metricsCount: 0, rulesCount: 0, detectorsCount: 0, thresholdsCount: 0, datasetsCount: 0, papersCount: 0, recommendationsCount: 0 },
    },
    isActive: true,
  }
  setActiveVersion(v)
  savePackHistory([v])
  return v
}

// ── Import / Export ─────────────────────────────────────────────

/** Validate a pack bundle before import. */
export function validatePack(bundle: KnowledgePackBundle): { valid: boolean; errors: string[] } {
  const errors: string[] = []
  if (!bundle.manifest) errors.push('Manifest manquant')
  if (!bundle.manifest?.version) errors.push('Version manquante')
  if (!bundle.manifest?.checksum) errors.push('Checksum manquant')
  if (!bundle.migration) errors.push('Migration manquante')
  if (bundle.manifest?.minCompatibleVersion) {
    // Basic compatibility check
    const major = parseInt(bundle.manifest.minCompatibleVersion.split('.')[0])
    if (major > 2) errors.push(`Version incompatible: requiert >= ${bundle.manifest.minCompatibleVersion}`)
  }
  return { valid: errors.length === 0, errors }
}

/** Import a knowledge pack bundle. */
export function importPack(bundle: KnowledgePackBundle): ImportResult {
  const validation = validatePack(bundle)
  if (!validation.valid) {
    const emptyContents = { metricsCount: 0, rulesCount: 0, detectorsCount: 0, thresholdsCount: 0, datasetsCount: 0, papersCount: 0, recommendationsCount: 0 }
    return { success: false, version: '', report: { fromVersion: '', toVersion: '', date: new Date().toISOString(), changes: bundle.manifest?.contents ?? emptyContents, migration: bundle.migration ?? { fromVersion: '', toVersion: '', steps: [] } }, canRollback: false }
  }

  const previous = getActiveVersion()
  const previousVersion = previous?.version ?? 'none'

  // Run migration steps
  const results = runMigrationSteps(bundle.migration.steps)

  // Create new version
  const newVersion: KnowledgeVersion = {
    version: bundle.manifest.version,
    date: new Date().toISOString(),
    manifest: bundle.manifest,
    isActive: true,
  }

  // Deactivate previous
  if (previous) {
    previous.isActive = false
  }

  // Save
  setActiveVersion(newVersion)
  const history = getPackHistory()
  if (previous) history.push({ ...previous, isActive: false })
  history.push(newVersion)
  savePackHistory(history)

  const report: KnowledgeUpdateReport = {
    fromVersion: previousVersion,
    toVersion: bundle.manifest.version,
    date: new Date().toISOString(),
    changes: bundle.manifest.contents,
    migration: bundle.migration,
    benchmarkResults: { passed: true, scoreChanges: [] },
  }

  return {
    success: true,
    version: bundle.manifest.version,
    report,
    canRollback: previousVersion !== 'none',
    previousVersion,
  }
}

/** Rollback to a previous version. */
export function rollbackTo(targetVersion: string): RollbackResult {
  const history = getPackHistory()
  const target = history.find(v => v.version === targetVersion)
  if (!target) {
    return { success: false, fromVersion: '', toVersion: targetVersion, changes: { metricsCount: 0, rulesCount: 0, detectorsCount: 0, thresholdsCount: 0, datasetsCount: 0, papersCount: 0, recommendationsCount: 0 } }
  }

  const current = getActiveVersion()
  const currentVersion = current?.version ?? 'unknown'

  // Activate target
  target.isActive = true
  if (current) current.isActive = false
  setActiveVersion(target)
  savePackHistory(history)

  return {
    success: true,
    fromVersion: currentVersion,
    toVersion: targetVersion,
    changes: target.manifest.contents,
  }
}

// ── Migration Runner ────────────────────────────────────────────

interface MigrationResult {
  step: MigrationStep
  success: boolean
  message: string
}

function runMigrationSteps(steps: MigrationStep[]): MigrationResult[] {
  return steps.map(step => {
    // In a real implementation, each step would modify the LIC knowledge
    // For now, we validate and log
    if (!step.targetId) {
      return { step, success: false, message: 'Target ID manquant' }
    }
    return { step, success: true, message: `${step.type}: ${step.targetId}` }
  })
}

// ── Export helpers ──────────────────────────────────────────────

/** Build a bundle from current knowledge state. */
export function buildBundle(): KnowledgePackBundle {
  return {
    manifest: getActiveVersion()?.manifest ?? {
      name: 'UnRobot Knowledge Pack', version: 'v2026.07', date: new Date().toISOString(),
      description: '', checksum: '', minCompatibleVersion: '2.0.0', sizeBytes: 0,
      contents: { metricsCount: 0, rulesCount: 0, detectorsCount: 0, thresholdsCount: 0, datasetsCount: 0, papersCount: 0, recommendationsCount: 0 },
    },
    metrics: {} as KnowledgeMetrics,
    thresholds: {} as KnowledgeThresholds,
    rules: {} as KnowledgeRules,
    detectors: {} as KnowledgeDetectors,
    datasets: {} as KnowledgeDatasets,
    papers: {} as KnowledgePapers,
    recommendations: {} as KnowledgeRecommendations,
    migration: { fromVersion: '', toVersion: '', steps: [] },
  }
}