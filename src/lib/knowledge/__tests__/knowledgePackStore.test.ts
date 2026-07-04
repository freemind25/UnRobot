/**
 * Tests — Knowledge Pack Store (15+)
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { useKnowledgePackStore } from '../knowledgePackStore'
import { exportPackAsJSON, createPack } from '../knowledgePackEngine'
import type { KnowledgeModuleSelection } from '../knowledgePackEngine'

const ALL_MODULES: KnowledgeModuleSelection = {
  metrics: true, patterns: true, rules: true, forensics: true,
  humanization: true, modeWeights: true, domainTemplates: true, phrases: true,
}

const MINIMAL_MODULES: KnowledgeModuleSelection = {
  metrics: true, patterns: false, rules: false, forensics: false,
  humanization: false, modeWeights: false, domainTemplates: false, phrases: false,
}

beforeEach(() => {
  useKnowledgePackStore.getState().reset()
})

describe('useKnowledgePackStore', () => {
  // ── Initial State ──────────────────────────────────────────────

  it('should have empty initial state', () => {
    const state = useKnowledgePackStore.getState()
    expect(state.packs).toHaveLength(0)
    expect(state.selectedPackId).toBeNull()
    expect(state.comparisonPair).toBeNull()
    expect(state.availableModules).toHaveLength(0)
    expect(state.stats).toBeNull()
    expect(state.isExporting).toBe(false)
    expect(state.importValidation).toBeNull()
  })

  // ── loadModuleInfo ─────────────────────────────────────────────

  it('loadModuleInfo should populate availableModules and stats', () => {
    const store = useKnowledgePackStore.getState()
    store.loadModuleInfo()

    const state = useKnowledgePackStore.getState()
    expect(state.availableModules).toHaveLength(8)
    expect(state.stats).not.toBeNull()
    expect(state.stats!.totalMetrics).toBeGreaterThan(0)
  })

  // ── createPack ─────────────────────────────────────────────────

  it('createPack should add a pack to the list', () => {
    const store = useKnowledgePackStore.getState()
    store.createPack({
      name: 'Test Pack',
      description: 'A test pack',
      modules: MINIMAL_MODULES,
    })

    const state = useKnowledgePackStore.getState()
    expect(state.packs).toHaveLength(1)
    expect(state.packs[0].name).toBe('Test Pack')
  })

  it('createPack should auto-select the new pack', () => {
    const store = useKnowledgePackStore.getState()
    store.createPack({
      name: 'Selected Pack',
      description: 'D',
      modules: MINIMAL_MODULES,
    })

    const state = useKnowledgePackStore.getState()
    expect(state.selectedPackId).toBe(state.packs[0].id)
  })

  it('createPack should store the domain', () => {
    const store = useKnowledgePackStore.getState()
    store.createPack({
      name: 'Domain Pack',
      description: 'D',
      domain: 'academic',
      modules: ALL_MODULES,
    })

    const state = useKnowledgePackStore.getState()
    expect(state.packs[0].domain).toBe('academic')
  })

  // ── deletePack ─────────────────────────────────────────────────

  it('deletePack should remove the pack from the list', () => {
    const store = useKnowledgePackStore.getState()
    store.createPack({ name: 'A', description: 'D', modules: MINIMAL_MODULES })
    store.createPack({ name: 'B', description: 'D', modules: MINIMAL_MODULES })
    const id = useKnowledgePackStore.getState().packs[0].id

    store.deletePack(id)

    expect(useKnowledgePackStore.getState().packs).toHaveLength(1)
    expect(useKnowledgePackStore.getState().packs[0].name).toBe('B')
  })

  it('deletePack should clear selectedPackId if it was selected', () => {
    const store = useKnowledgePackStore.getState()
    store.createPack({ name: 'A', description: 'D', modules: MINIMAL_MODULES })
    const id = useKnowledgePackStore.getState().selectedPackId

    store.deletePack(id!)

    expect(useKnowledgePackStore.getState().selectedPackId).toBeNull()
  })

  it('deletePack should clear comparisonPair if the deleted pack is in it', () => {
    const store = useKnowledgePackStore.getState()
    store.createPack({ name: 'A', description: 'D', modules: MINIMAL_MODULES })
    store.createPack({ name: 'B', description: 'D', modules: MINIMAL_MODULES })
    const [idA, idB] = useKnowledgePackStore.getState().packs.map((p) => p.id)
    store.setComparisonPair([idA, idB])

    store.deletePack(idA)

    expect(useKnowledgePackStore.getState().comparisonPair).toBeNull()
  })

  // ── selectPack ─────────────────────────────────────────────────

  it('selectPack should update selectedPackId', () => {
    const store = useKnowledgePackStore.getState()
    store.createPack({ name: 'A', description: 'D', modules: MINIMAL_MODULES })
    const id = useKnowledgePackStore.getState().packs[0].id

    store.selectPack(id)
    expect(useKnowledgePackStore.getState().selectedPackId).toBe(id)

    store.selectPack(null)
    expect(useKnowledgePackStore.getState().selectedPackId).toBeNull()
  })

  // ── setComparisonPair ──────────────────────────────────────────

  it('setComparisonPair should set and clear pair', () => {
    const store = useKnowledgePackStore.getState()
    store.setComparisonPair(['a', 'b'])
    expect(useKnowledgePackStore.getState().comparisonPair).toEqual(['a', 'b'])

    store.setComparisonPair(null)
    expect(useKnowledgePackStore.getState().comparisonPair).toBeNull()
  })

  // ── exportPack ─────────────────────────────────────────────────

  it('exportPack should return JSON string for existing pack', () => {
    const store = useKnowledgePackStore.getState()
    store.createPack({ name: 'Exportable', description: 'D', modules: MINIMAL_MODULES })
    const id = useKnowledgePackStore.getState().packs[0].id

    const json = store.exportPack(id)
    expect(json).not.toBeNull()
    expect(() => JSON.parse(json!)).not.toThrow()
  })

  it('exportPack should return null for non-existent pack', () => {
    const store = useKnowledgePackStore.getState()
    const json = store.exportPack('nonexistent')
    expect(json).toBeNull()
  })

  // ── importPack ─────────────────────────────────────────────────

  it('importPack should add a valid pack', () => {
    const store = useKnowledgePackStore.getState()
    const original = createPack({
      name: 'To Import',
      description: 'D',
      modules: MINIMAL_MODULES,
    })
    const json = exportPackAsJSON(original)

    const validation = store.importPack(json)
    expect(validation!.valid).toBe(true)
    expect(useKnowledgePackStore.getState().packs).toHaveLength(1)
    expect(useKnowledgePackStore.getState().packs[0].name).toBe('To Import')
  })

  it('importPack should set importValidation on failure', () => {
    const store = useKnowledgePackStore.getState()
    const validation = store.importPack('not valid json')

    expect(validation!.valid).toBe(false)
    expect(useKnowledgePackStore.getState().importValidation).not.toBeNull()
    expect(useKnowledgePackStore.getState().importValidation!.errors.length).toBeGreaterThan(0)
    expect(useKnowledgePackStore.getState().packs).toHaveLength(0)
  })

  // ── reset ──────────────────────────────────────────────────────

  it('reset should clear all state', () => {
    const store = useKnowledgePackStore.getState()
    store.loadModuleInfo()
    store.createPack({ name: 'A', description: 'D', modules: MINIMAL_MODULES })
    store.setComparisonPair(['x', 'y'])

    store.reset()

    const state = useKnowledgePackStore.getState()
    expect(state.packs).toHaveLength(0)
    expect(state.selectedPackId).toBeNull()
    expect(state.comparisonPair).toBeNull()
    expect(state.isExporting).toBe(false)
    expect(state.importValidation).toBeNull()
  })
})