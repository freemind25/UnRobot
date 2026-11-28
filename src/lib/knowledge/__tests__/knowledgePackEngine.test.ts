/**
 * Tests — Knowledge Pack Engine (25+)
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  createPack,
  exportPackAsJSON,
  importPackFromJSON,
  comparePacks,
  listAvailableModules,
  getPackStats,
  applyOverrides,
} from '../knowledgePackEngine'
import type { KnowledgePack, KnowledgeModuleSelection } from '../knowledgePackEngine'

// ── listAvailableModules ───────────────────────────────────────────

describe('listAvailableModules', () => {
  it('should return exactly 8 modules', () => {
    const modules = listAvailableModules()
    expect(modules).toHaveLength(8)
  })

  it('each module should have id, label, description, itemCount', () => {
    const modules = listAvailableModules()
    for (const m of modules) {
      expect(m).toHaveProperty('id')
      expect(m).toHaveProperty('label')
      expect(m).toHaveProperty('description')
      expect(m).toHaveProperty('itemCount')
      expect(typeof m.id).toBe('string')
      expect(typeof m.label).toBe('string')
      expect(typeof m.description).toBe('string')
      expect(typeof m.itemCount).toBe('number')
      expect(m.itemCount).toBeGreaterThanOrEqual(0)
    }
  })

  it('should include all expected module ids', () => {
    const ids = listAvailableModules().map((m) => m.id)
    expect(ids).toContain('metrics')
    expect(ids).toContain('patterns')
    expect(ids).toContain('rules')
    expect(ids).toContain('forensics')
    expect(ids).toContain('humanization')
    expect(ids).toContain('modeWeights')
    expect(ids).toContain('domainTemplates')
    expect(ids).toContain('phrases')
  })

  it('metrics module should have positive item count', () => {
    const metrics = listAvailableModules().find((m) => m.id === 'metrics')
    expect(metrics!.itemCount).toBeGreaterThan(0)
  })

  it('patterns module should have positive item count', () => {
    const patterns = listAvailableModules().find((m) => m.id === 'patterns')
    expect(patterns!.itemCount).toBeGreaterThan(0)
  })
})

// ── getPackStats ───────────────────────────────────────────────────

describe('getPackStats', () => {
  it('should return all 6 stat fields', () => {
    const stats = getPackStats()
    expect(stats).toHaveProperty('totalMetrics')
    expect(stats).toHaveProperty('totalPatterns')
    expect(stats).toHaveProperty('totalRules')
    expect(stats).toHaveProperty('totalForensics')
    expect(stats).toHaveProperty('totalModes')
    expect(stats).toHaveProperty('totalDomains')
  })

  it('all stat values should be positive integers', () => {
    const stats = getPackStats()
    for (const [key, val] of Object.entries(stats)) {
      expect(val).toBeGreaterThan(0)
      expect(Number.isInteger(val)).toBe(true)
    }
  })

  it('totalMetrics should match listAvailableModules metrics count', () => {
    const stats = getPackStats()
    const mods = listAvailableModules()
    const metricsMod = mods.find((m) => m.id === 'metrics')
    expect(stats.totalMetrics).toBe(metricsMod!.itemCount)
  })

  it('totalDomains should be 6', () => {
    const stats = getPackStats()
    expect(stats.totalDomains).toBe(6)
  })
})

// ── createPack ─────────────────────────────────────────────────────

describe('createPack', () => {
  const allModules: KnowledgeModuleSelection = {
    metrics: true, patterns: true, rules: true, forensics: true,
    humanization: true, modeWeights: true, domainTemplates: true, phrases: true,
  }

  it('should create a pack with minimal config', () => {
    const minimal: KnowledgeModuleSelection = {
      metrics: true, patterns: false, rules: false, forensics: false,
      humanization: false, modeWeights: false, domainTemplates: false, phrases: false,
    }
    const pack = createPack({
      name: 'Pack test minimal',
      description: 'Un pack minimal',
      modules: minimal,
    })
    expect(pack.name).toBe('Pack test minimal')
    expect(pack.description).toBe('Un pack minimal')
    expect(pack.version).toBe('5.0.0')
    expect(pack.id).toMatch(/^kp-/)
    expect(pack.checksum).toMatch(/^[0-9a-f]+$/)
    expect(pack.modules).toEqual(minimal)
    expect(pack.data).toHaveProperty('metrics')
    expect(pack.data).not.toHaveProperty('patterns')
    expect(pack.overrides).toEqual({})
  })

  it('should create a pack with a domain', () => {
    const pack = createPack({
      name: 'Pack académique',
      description: 'Pack pour le domaine académique',
      domain: 'academic',
      modules: { ...allModules },
    })
    expect(pack.domain).toBe('academic')
  })

  it('should create a pack with overrides', () => {
    const overrides = {
      metricWeights: { burstiness: 0.25 },
      forensicsThreshold: 80,
    }
    const pack = createPack({
      name: 'Pack avec overrides',
      description: 'Test overrides',
      modules: allModules,
      overrides,
    })
    expect(pack.overrides).toEqual(overrides)
  })

  it('should include correct data keys based on selected modules', () => {
    const modules: KnowledgeModuleSelection = {
      metrics: true, patterns: true, rules: false, forensics: false,
      humanization: false, modeWeights: true, domainTemplates: false, phrases: false,
    }
    const pack = createPack({
      name: 'Data key test',
      description: 'Test',
      modules,
    })
    expect(pack.data).toHaveProperty('metrics')
    expect(pack.data).toHaveProperty('patterns')
    expect(pack.data).toHaveProperty('modeWeights')
    expect(pack.data).not.toHaveProperty('details')
    expect(pack.data).not.toHaveProperty('forensics')
    expect(pack.data).not.toHaveProperty('humanization')
    expect(pack.data).not.toHaveProperty('domainTemplates')
    expect(pack.data).not.toHaveProperty('aiPhrases')
  })

  it('should generate a unique id for each pack', () => {
    const p1 = createPack({ name: 'A', description: 'D', modules: allModules })
    const p2 = createPack({ name: 'B', description: 'D', modules: allModules })
    expect(p1.id).not.toBe(p2.id)
  })

  it('should set exportedAt to a valid ISO date', () => {
    const pack = createPack({ name: 'Date test', description: 'D', modules: allModules })
    expect(() => new Date(pack.exportedAt).toISOString()).not.toThrow()
  })

  it('should include rules module with details and checklist', () => {
    const modules: KnowledgeModuleSelection = {
      metrics: false, patterns: false, rules: true, forensics: false,
      humanization: false, modeWeights: false, domainTemplates: false, phrases: false,
    }
    const pack = createPack({ name: 'Rules test', description: 'D', modules })
    expect(pack.data).toHaveProperty('details')
    expect(pack.data).toHaveProperty('checklist')
    expect(Array.isArray(pack.data.details)).toBe(true)
    expect(Array.isArray(pack.data.checklist)).toBe(true)
  })

  it('domain pack should include only that domain in domainTemplates', () => {
    const pack = createPack({
      name: 'Domain pack',
      description: 'D',
      domain: 'legal',
      modules: { ...allModules, domainTemplates: true },
    })
    expect(pack.data).toHaveProperty('domainTemplates')
    const dt = pack.data.domainTemplates as Record<string, unknown>
    expect(Object.keys(dt)).toEqual(['legal'])
  })
})

// ── exportPackAsJSON ───────────────────────────────────────────────

describe('exportPackAsJSON', () => {
  it('should produce valid JSON', () => {
    const pack = createPack({
      name: 'Export test',
      description: 'D',
      modules: { metrics: true, patterns: false, rules: false, forensics: false, humanization: false, modeWeights: false, domainTemplates: false, phrases: false },
    })
    const json = exportPackAsJSON(pack)
    expect(() => JSON.parse(json)).not.toThrow()
  })

  it('should contain the pack name in the JSON', () => {
    const pack = createPack({
      name: 'Mon Pack Spécial',
      description: 'D',
      modules: { metrics: true, patterns: false, rules: false, forensics: false, humanization: false, modeWeights: false, domainTemplates: false, phrases: false },
    })
    const json = exportPackAsJSON(pack)
    expect(json).toContain('Mon Pack Spécial')
  })

  it('should produce pretty-printed JSON', () => {
    const pack = createPack({
      name: 'Pretty test',
      description: 'D',
      modules: { metrics: true, patterns: false, rules: false, forensics: false, humanization: false, modeWeights: false, domainTemplates: false, phrases: false },
    })
    const json = exportPackAsJSON(pack)
    expect(json).toContain('  ') // indentation
    expect(json).toContain('\n') // newlines
  })
})

// ── importPackFromJSON ─────────────────────────────────────────────

describe('importPackFromJSON', () => {
  it('should successfully import a valid pack JSON', () => {
    const original = createPack({
      name: 'Import test',
      description: 'Pack pour import',
      modules: { metrics: true, patterns: false, rules: true, forensics: false, humanization: false, modeWeights: false, domainTemplates: false, phrases: false },
    })
    const json = exportPackAsJSON(original)
    const result = importPackFromJSON(json)
    expect(result.validation.valid).toBe(true)
    expect(result.validation.errors).toHaveLength(0)
    expect(result.pack.name).toBe('Import test')
  })

  it('should reject malformed JSON', () => {
    const result = importPackFromJSON('{invalid json!!!')
    expect(result.validation.valid).toBe(false)
    expect(result.validation.errors.length).toBeGreaterThan(0)
    expect(result.validation.errors[0]).toContain('JSON invalide')
  })

  it('should reject non-object JSON (array)', () => {
    const result = importPackFromJSON('[1,2,3]')
    expect(result.validation.valid).toBe(false)
    expect(result.validation.errors[0]).toContain('objet')
  })

  it('should reject JSON missing required fields', () => {
    const result = importPackFromJSON(JSON.stringify({ name: 'test' }))
    expect(result.validation.valid).toBe(false)
    // Missing: description, version, checksum, exportedAt, modules, data
    expect(result.validation.errors.length).toBeGreaterThanOrEqual(4)
  })

  it('should reject invalid domain', () => {
    const pack = createPack({
      name: 'Domain test',
      description: 'D',
      modules: { metrics: true, patterns: false, rules: false, forensics: false, humanization: false, modeWeights: false, domainTemplates: false, phrases: false },
    })
    const obj = JSON.parse(exportPackAsJSON(pack))
    obj.domain = 'invalid_domain'
    const result = importPackFromJSON(JSON.stringify(obj))
    expect(result.validation.valid).toBe(false)
    expect(result.validation.errors.some((e) => e.includes('Domaine invalide'))).toBe(true)
  })

  it('should reject if modules field has non-boolean values', () => {
    const pack = createPack({
      name: 'Module test',
      description: 'D',
      modules: { metrics: true, patterns: false, rules: false, forensics: false, humanization: false, modeWeights: false, domainTemplates: false, phrases: false },
    })
    const obj = JSON.parse(exportPackAsJSON(pack))
    obj.modules.metrics = 'true' // string instead of boolean
    const result = importPackFromJSON(JSON.stringify(obj))
    expect(result.validation.valid).toBe(false)
    expect(result.validation.errors.some((e) => e.includes('metrics'))).toBe(true)
  })

  it('should detect checksum mismatch', () => {
    const pack = createPack({
      name: 'Checksum test',
      description: 'D',
      modules: { metrics: true, patterns: false, rules: false, forensics: false, humanization: false, modeWeights: false, domainTemplates: false, phrases: false },
    })
    const obj = JSON.parse(exportPackAsJSON(pack))
    obj.checksum = 'deadbeef'
    const result = importPackFromJSON(JSON.stringify(obj))
    expect(result.validation.valid).toBe(false)
    expect(result.validation.errors.some((e) => e.includes('Checksum'))).toBe(true)
  })
})

// ── comparePacks ───────────────────────────────────────────────────

describe('comparePacks', () => {
  it('identical packs should show no differences', () => {
    const config = {
      name: 'Same pack',
      description: 'D',
      modules: { metrics: true, patterns: false, rules: false, forensics: false, humanization: false, modeWeights: false, domainTemplates: false, phrases: false } as KnowledgeModuleSelection,
    }
    const a = createPack(config)
    const b = createPack(config)
    // Force same data and checksum for comparison
    b.data = a.data
    b.checksum = a.checksum
    const diff = comparePacks(a, b)
    expect(diff.added).toHaveLength(0)
    expect(diff.removed).toHaveLength(0)
    expect(diff.modified).toHaveLength(0)
    expect(diff.summary).toContain('identiques')
  })

  it('should detect additions', () => {
    const a = createPack({
      name: 'Pack A',
      description: 'D',
      modules: { metrics: true, patterns: false, rules: false, forensics: false, humanization: false, modeWeights: false, domainTemplates: false, phrases: false },
    })
    const b = createPack({
      name: 'Pack B',
      description: 'D',
      modules: { metrics: true, patterns: true, rules: false, forensics: false, humanization: false, modeWeights: false, domainTemplates: false, phrases: false },
    })
    const diff = comparePacks(a, b)
    expect(diff.added.length).toBeGreaterThan(0)
  })

  it('should detect removals', () => {
    const a = createPack({
      name: 'Pack A',
      description: 'D',
      modules: { metrics: true, patterns: true, rules: true, forensics: false, humanization: false, modeWeights: false, domainTemplates: false, phrases: false },
    })
    const b = createPack({
      name: 'Pack B',
      description: 'D',
      modules: { metrics: true, patterns: false, rules: false, forensics: false, humanization: false, modeWeights: false, domainTemplates: false, phrases: false },
    })
    const diff = comparePacks(a, b)
    expect(diff.removed.length).toBeGreaterThan(0)
  })

  it('should include a summary string', () => {
    const a = createPack({
      name: 'Alpha',
      description: 'D',
      modules: { metrics: true, patterns: false, rules: false, forensics: false, humanization: false, modeWeights: false, domainTemplates: false, phrases: false },
    })
    const b = createPack({
      name: 'Beta',
      description: 'D',
      modules: { metrics: true, patterns: true, rules: false, forensics: false, humanization: false, modeWeights: false, domainTemplates: false, phrases: false },
    })
    const diff = comparePacks(a, b)
    expect(typeof diff.summary).toBe('string')
    expect(diff.summary.length).toBeGreaterThan(0)
  })
})

// ── applyOverrides ─────────────────────────────────────────────────

describe('applyOverrides', () => {
  it('should apply metric weight overrides', () => {
    const pack = createPack({
      name: 'Override test',
      description: 'D',
      modules: { metrics: true, patterns: false, rules: false, forensics: false, humanization: false, modeWeights: false, domainTemplates: false, phrases: false },
      overrides: { metricWeights: { burstiness: 0.99 } },
    })
    const result = applyOverrides(pack)
    expect(result).toHaveProperty('metrics')
    const metrics = result.metrics as Record<string, { weight: number }>
    expect(metrics.burstiness.weight).toBe(0.99)
  })

  it('should apply forensics threshold override', () => {
    const pack = createPack({
      name: 'Forensics override',
      description: 'D',
      modules: { metrics: false, patterns: false, rules: false, forensics: true, humanization: false, modeWeights: false, domainTemplates: false, phrases: false },
      overrides: { forensicsThreshold: 99 },
    })
    const result = applyOverrides(pack)
    expect(result).toHaveProperty('forensics')
    const forensics = result.forensics as { globalThreshold: number }
    expect(forensics.globalThreshold).toBe(99)
  })

  it('should include domain template when domain is set', () => {
    const pack = createPack({
      name: 'Domain override',
      description: 'D',
      domain: 'academic',
      modules: { metrics: false, patterns: false, rules: false, forensics: false, humanization: false, modeWeights: false, domainTemplates: true, phrases: false },
    })
    const result = applyOverrides(pack)
    expect(result).toHaveProperty('domainTemplate')
    expect((result.domainTemplate as { id: string }).id).toBe('academic')
  })

  it('should pass through generic overrides', () => {
    const pack = createPack({
      name: 'Generic override',
      description: 'D',
      modules: { metrics: false, patterns: false, rules: false, forensics: false, humanization: false, modeWeights: false, domainTemplates: false, phrases: false },
      overrides: { customSetting: true, maxIterations: 42 },
    })
    const result = applyOverrides(pack)
    expect(result.customSetting).toBe(true)
    expect(result.maxIterations).toBe(42)
  })

  it('should not mutate the original pack', () => {
    const pack = createPack({
      name: 'Immutable test',
      description: 'D',
      modules: { metrics: true, patterns: false, rules: false, forensics: false, humanization: false, modeWeights: false, domainTemplates: false, phrases: false },
      overrides: { metricWeights: { burstiness: 0.5 } },
    })
    const originalDataStr = JSON.stringify(pack.data)
    applyOverrides(pack)
    expect(JSON.stringify(pack.data)).toBe(originalDataStr)
  })
})