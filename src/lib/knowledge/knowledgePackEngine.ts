/**
 * Knowledge Pack Engine — Avancé
 *
 * Permet de créer, exporter, importer, comparer et manipuler des
 * Knowledge Packs (sous-ensembles modulaires du LIC).
 *
 * Public API : createPack, exportPackAsJSON, importPackFromJSON,
 *              comparePacks, listAvailableModules, getPackStats, applyOverrides.
 */

import { knowledge } from './registry'
import { DOMAIN_TEMPLATES } from './domainTemplates'
import type { DomainType } from './domainTemplates'
import type { MetricConfig, PatternDef, DetailRule, ChecklistRule, HumanizationKnowledge, ForensicsConfig, ModeWeightProfile, WeightedPhrase, WeightedConnector } from './types'

// ── Public Types ───────────────────────────────────────────────────────

export interface KnowledgeModuleSelection {
  metrics: boolean
  patterns: boolean
  rules: boolean
  forensics: boolean
  humanization: boolean
  modeWeights: boolean
  domainTemplates: boolean
  phrases: boolean
}

export interface KnowledgePack {
  id: string
  name: string
  description: string
  version: string
  domain?: DomainType
  modules: KnowledgeModuleSelection
  data: Record<string, unknown>
  overrides: Record<string, unknown>
  exportedAt: string
  checksum: string
}

export interface PackDiffResult {
  added: string[]
  removed: string[]
  modified: Array<{ path: string; before: unknown; after: unknown }>
  summary: string
}

export interface ModuleInfo {
  id: string
  label: string
  description: string
  itemCount: number
}

export interface PackStats {
  totalMetrics: number
  totalPatterns: number
  totalRules: number
  totalForensics: number
  totalModes: number
  totalDomains: number
}

// ── Helpers ───────────────────────────────────────────────────────────

/** Deterministic hash from a string (simple djb2 + hex). */
function hashString(str: string): string {
  let h = 5381
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) + h + str.charCodeAt(i)) & 0xffffffff
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}

/** Deterministic pack ID from name + timestamp seed. */
function generatePackId(name: string): string {
  const seed = name + '-' + Date.now()
  return 'kp-' + hashString(seed)
}

/** Compute checksum of a pack's data payload. */
function computeChecksum(data: Record<string, unknown>): string {
  return hashString(JSON.stringify(data))
}

/** Serialize a RegExp to a plain object so JSON.stringify works. */
function serializeRegex(r: RegExp): { source: string; flags: string } {
  return { source: r.source, flags: r.flags }
}

/** Deep diff between two values, returning flat paths that changed. */
function deepDiff(a: unknown, b: unknown, prefix = ''): PackDiffResult {
  const added: string[] = []
  const removed: string[] = []
  const modified: Array<{ path: string; before: unknown; after: unknown }> = []

  if (a === b) return { added, removed, modified, summary: '' }

  // Both are objects
  if (typeof a === 'object' && a !== null && !Array.isArray(a) &&
      typeof b === 'object' && b !== null && !Array.isArray(b)) {
    const aKeys = new Set(Object.keys(a as Record<string, unknown>))
    const bKeys = new Set(Object.keys(b as Record<string, unknown>))

    // Added keys
    for (const k of bKeys) {
      if (!aKeys.has(k)) {
        added.push(prefix ? `${prefix}.${k}` : k)
      }
    }

    // Removed keys
    for (const k of aKeys) {
      if (!bKeys.has(k)) {
        removed.push(prefix ? `${prefix}.${k}` : k)
      }
    }

    // Shared keys — recurse
    for (const k of aKeys) {
      if (bKeys.has(k)) {
        const sub = deepDiff(
          (a as Record<string, unknown>)[k],
          (b as Record<string, unknown>)[k],
          prefix ? `${prefix}.${k}` : k,
        )
        added.push(...sub.added)
        removed.push(...sub.removed)
        modified.push(...sub.modified)
      }
    }
  } else if (Array.isArray(a) && Array.isArray(b)) {
    // Arrays: compare by length then elements
    if (a.length !== b.length) {
      modified.push({ path: prefix || '[array]', before: a.length, after: b.length })
    }
    const maxLen = Math.max(a.length, b.length)
    for (let i = 0; i < maxLen; i++) {
      const sub = deepDiff(a[i], b[i], `${prefix}[${i}]`)
      added.push(...sub.added)
      removed.push(...sub.removed)
      modified.push(...sub.modified)
    }
  } else {
    // Primitive change
    modified.push({ path: prefix || 'value', before: a, after: b })
  }

  return { added, removed, modified, summary: '' }
}

// ── Gather data from the LIC registry ─────────────────────────────────

function gatherModuleData(modules: KnowledgeModuleSelection, domain?: DomainType): Record<string, unknown> {
  const data: Record<string, unknown> = {}

  if (modules.metrics) {
    const metrics = knowledge.allMetrics()
    // Serialize MetricConfig, stripping functions
    data.metrics = Object.fromEntries(
      Object.entries(metrics).map(([k, v]) => [k, serializeMetricConfig(v)])
    )
  }

  if (modules.patterns) {
    const patterns = knowledge.patterns()
    data.patterns = patterns.map(p => ({
      category: p.category,
      severity: p.severity,
      points: p.points,
      regex: serializeRegex(p.regex),
      issue: p.issue,
      suggestion: p.suggestion,
    }))
  }

  if (modules.rules) {
    data.details = knowledge.allDetails().map(r => ({ ...r }))
    data.checklist = knowledge.checklist().map(r => ({ ...r }))
  }

  if (modules.forensics) {
    data.forensics = JSON.parse(JSON.stringify(knowledge.forensics()))
  }

  if (modules.humanization) {
    data.humanization = JSON.parse(JSON.stringify(knowledge.humanization()))
  }

  if (modules.modeWeights) {
    const profiles = knowledge.allModeProfiles()
    data.modeWeights = Object.fromEntries(
      Object.entries(profiles).map(([k, v]) => [k, { ...v }])
    )
  }

  if (modules.domainTemplates) {
    if (domain) {
      data.domainTemplates = { [domain]: JSON.parse(JSON.stringify(DOMAIN_TEMPLATES[domain])) }
    } else {
      data.domainTemplates = JSON.parse(JSON.stringify(DOMAIN_TEMPLATES))
    }
  }

  if (modules.phrases) {
    data.aiPhrases = knowledge.aiPhrases().map(p => ({ ...p }))
    data.connectors = knowledge.connectors().map(c => ({ ...c }))
  }

  return data
}

function serializeMetricConfig(m: MetricConfig): Record<string, unknown> {
  const obj: Record<string, unknown> = {
    id: m.id,
    label: m.label,
    weight: m.weight,
  }
  if (m.multiplier !== undefined) obj.multiplier = m.multiplier
  if (m.minWords !== undefined) obj.minWords = m.minWords
  if (m.minSentences !== undefined) obj.minSentences = m.minSentences
  if (m.minUniqueWords !== undefined) obj.minUniqueWords = m.minUniqueWords
  if (m.thresholds) obj.thresholds = { ...m.thresholds }
  if (m.params) obj.params = { ...m.params }
  return obj
}

// ── Public API ────────────────────────────────────────────────────────

/** Current LIC version string. */
const LIC_VERSION = '5.0.0'

/**
 * Create a knowledge pack from the current LIC registry.
 */
export function createPack(config: {
  name: string
  description: string
  domain?: DomainType
  modules: KnowledgeModuleSelection
  overrides?: Record<string, unknown>
}): KnowledgePack {
  const data = gatherModuleData(config.modules, config.domain)
  const checksum = computeChecksum(data)

  const pack: KnowledgePack = {
    id: generatePackId(config.name),
    name: config.name,
    description: config.description,
    version: LIC_VERSION,
    domain: config.domain,
    modules: { ...config.modules },
    data,
    overrides: config.overrides ? { ...config.overrides } : {},
    exportedAt: new Date().toISOString(),
    checksum,
  }

  return pack
}

/**
 * Serialize a KnowledgePack to a pretty JSON string.
 */
export function exportPackAsJSON(pack: KnowledgePack): string {
  // Clone and strip the id (regenerated on import)
  const exportable = {
    ...pack,
    data: pack.data,
  }
  return JSON.stringify(exportable, null, 2)
}

/**
 * Import a KnowledgePack from a JSON string.
 * Validates structure and required fields.
 */
export function importPackFromJSON(json: string): {
  pack: KnowledgePack
  validation: { valid: boolean; errors: string[] }
} {
  const errors: string[] = []

  // Parse JSON
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    return {
      pack: null as unknown as KnowledgePack,
      validation: { valid: false, errors: ['JSON invalide : syntaxe incorrecte.'] },
    }
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return {
      pack: null as unknown as KnowledgePack,
      validation: { valid: false, errors: ['Le contenu doit être un objet JSON.'] },
    }
  }

  const obj = parsed as Record<string, unknown>

  // Required string fields
  for (const field of ['name', 'description', 'version', 'checksum', 'exportedAt']) {
    if (typeof obj[field] !== 'string' || (obj[field] as string).trim() === '') {
      errors.push(`Champ requis manquant ou vide : "${field}".`)
    }
  }

  // Validate modules
  const moduleKeys: (keyof KnowledgeModuleSelection)[] = [
    'metrics', 'patterns', 'rules', 'forensics',
    'humanization', 'modeWeights', 'domainTemplates', 'phrases',
  ]
  if (typeof obj.modules !== 'object' || obj.modules === null || Array.isArray(obj.modules)) {
    errors.push('Champ "modules" manquant ou invalide.')
  } else {
    const mods = obj.modules as Record<string, unknown>
    for (const key of moduleKeys) {
      if (typeof mods[key] !== 'boolean') {
        errors.push(`modules.${key} doit être un booléen.`)
      }
    }
  }

  // Validate data
  if (typeof obj.data !== 'object' || obj.data === null || Array.isArray(obj.data)) {
    errors.push('Champ "data" manquant ou invalide.')
  }

  // Validate overrides (optional, default empty)
  const overrides = (typeof obj.overrides === 'object' && obj.overrides !== null && !Array.isArray(obj.overrides))
    ? obj.overrides as Record<string, unknown>
    : {}

  // Validate domain (optional)
  const validDomains: DomainType[] = ['academic', 'journalistic', 'technical', 'creative', 'business', 'legal']
  const domain = obj.domain as string | undefined
  if (domain !== undefined && !validDomains.includes(domain as DomainType)) {
    errors.push(`Domaine invalide : "${domain}". Valeurs attendues : ${validDomains.join(', ')}.`)
  }

  if (errors.length > 0) {
    return {
      pack: null as unknown as KnowledgePack,
      validation: { valid: false, errors },
    }
  }

  // Build the pack
  const pack: KnowledgePack = {
    id: generatePackId(obj.name as string),
    name: obj.name as string,
    description: obj.description as string,
    version: obj.version as string,
    domain: domain as DomainType | undefined,
    modules: obj.modules as KnowledgeModuleSelection,
    data: obj.data as Record<string, unknown>,
    overrides,
    exportedAt: obj.exportedAt as string,
    checksum: obj.checksum as string,
  }

  // Verify checksum
  const expectedChecksum = computeChecksum(pack.data)
  if (expectedChecksum !== pack.checksum) {
    return {
      pack,
      validation: {
        valid: false,
        errors: [`Checksum invalide. Attendu ${expectedChecksum}, reçu ${pack.checksum}. Les données ont peut-être été modifiées.`],
      },
    }
  }

  return { pack, validation: { valid: true, errors: [] } }
}

/**
 * Compare two knowledge packs and return a diff.
 */
export function comparePacks(a: KnowledgePack, b: KnowledgePack): PackDiffResult {
  const diff = deepDiff(a.data, b.data)
  const parts: string[] = []
  if (diff.added.length > 0) parts.push(`${diff.added.length} ajout(s)`)
  if (diff.removed.length > 0) parts.push(`${diff.removed.length} suppression(s)`)
  if (diff.modified.length > 0) parts.push(`${diff.modified.length} modification(s)`)

  return {
    ...diff,
    summary: parts.length > 0
      ? `Différence entre "${a.name}" (v${a.version}) et "${b.name}" (v${b.version}) : ${parts.join(', ')}.`
      : `Les packs "${a.name}" et "${b.name}" sont identiques.`,
  }
}

/**
 * List all available knowledge modules with metadata.
 */
export function listAvailableModules(): ModuleInfo[] {
  return [
    {
      id: 'metrics',
      label: 'Métriques',
      description: 'Configurations des métriques composites (poids, seuils, multiplicateurs)',
      itemCount: Object.keys(knowledge.allMetrics()).length,
    },
    {
      id: 'patterns',
      label: 'Patterns IA',
      description: 'Motifs textuels typiques de l\'IA (français + anglais)',
      itemCount: knowledge.patterns().length,
    },
    {
      id: 'rules',
      label: 'Règles',
      description: 'Règles de détails et checklist de détection',
      itemCount: knowledge.allDetails().length + knowledge.checklist().length,
    },
    {
      id: 'forensics',
      label: 'Forensique',
      description: 'Configuration du moteur forensique et indicateurs',
      itemCount: Object.keys(knowledge.forensics().indicators).length,
    },
    {
      id: 'humanization',
      label: 'Humanisation',
      description: 'Sous-scores d\'humanisation, classification et listes de détection',
      itemCount: Object.keys(knowledge.humanization().scores).length,
    },
    {
      id: 'modeWeights',
      label: 'Poids par mode',
      description: 'Profils de pondération des métriques par mode d\'humanisation',
      itemCount: Object.keys(knowledge.allModeProfiles()).length,
    },
    {
      id: 'domainTemplates',
      label: 'Domaines',
      description: 'Templates de seuils et patterns spécifiques par domaine d\'écriture',
      itemCount: Object.keys(DOMAIN_TEMPLATES).length,
    },
    {
      id: 'phrases',
      label: 'Phrases & Connecteurs',
      description: 'Phrases génériques IA et connecteurs logiques avec poids de risque',
      itemCount: knowledge.aiPhrases().length + knowledge.connectors().length,
    },
  ]
}

/**
 * Get aggregate stats about the current knowledge base.
 */
export function getPackStats(): PackStats {
  return {
    totalMetrics: Object.keys(knowledge.allMetrics()).length,
    totalPatterns: knowledge.patterns().length,
    totalRules: knowledge.allDetails().length + knowledge.checklist().length,
    totalForensics: Object.keys(knowledge.forensics().indicators).length,
    totalModes: Object.keys(knowledge.allModeProfiles()).length,
    totalDomains: Object.keys(DOMAIN_TEMPLATES).length,
  }
}

/**
 * Apply overrides from a pack onto the current knowledge base.
 * Returns a new effective configuration with overrides merged.
 */
export function applyOverrides(pack: KnowledgePack): Record<string, unknown> {
  const effective: Record<string, unknown> = {}

  // Start with current data
  if (pack.modules.metrics) {
    effective.metrics = { ...knowledge.allMetrics() }
    // Override metric weights
    if (pack.overrides.metricWeights && typeof pack.overrides.metricWeights === 'object') {
      const metricOverrides = pack.overrides.metricWeights as Record<string, unknown>
      const metrics = effective.metrics as Record<string, MetricConfig>
      for (const [key, val] of Object.entries(metricOverrides)) {
        if (metrics[key] && typeof val === 'number') {
          metrics[key] = { ...metrics[key], weight: val }
        }
      }
    }
  }

  if (pack.modules.modeWeights) {
    effective.modeWeights = { ...knowledge.allModeProfiles() }
  }

  if (pack.modules.forensics) {
    effective.forensics = JSON.parse(JSON.stringify(knowledge.forensics()))
    if (pack.overrides.forensicsThreshold && typeof pack.overrides.forensicsThreshold === 'number') {
      (effective.forensics as ForensicsConfig).globalThreshold = pack.overrides.forensicsThreshold as number
    }
  }

  if (pack.modules.domainTemplates) {
    const domain = pack.domain
    if (domain) {
      effective.domainTemplate = { ...DOMAIN_TEMPLATES[domain] }
    }
  }

  // Apply generic overrides for modules not covered above
  for (const [key, val] of Object.entries(pack.overrides)) {
    if (key === 'metricWeights' || key === 'forensicsThreshold') continue
    effective[key] = val
  }

  return effective
}