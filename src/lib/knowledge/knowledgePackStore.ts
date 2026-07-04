/**
 * Knowledge Pack Store — Zustand
 *
 * État local pour la gestion des Knowledge Packs :
 * création, suppression, sélection, export, import, comparaison.
 */

import { create } from 'zustand'
import {
  createPack as engineCreatePack,
  exportPackAsJSON,
  importPackFromJSON,
  listAvailableModules,
  getPackStats,
} from './knowledgePackEngine'
import type { KnowledgePack, KnowledgeModuleSelection, PackDiffResult, ModuleInfo } from './knowledgePackEngine'
import type { DomainType } from './domainTemplates'

interface KnowledgePackState {
  packs: KnowledgePack[]
  selectedPackId: string | null
  comparisonPair: [string, string] | null
  availableModules: ModuleInfo[]
  stats: {
    totalMetrics: number
    totalPatterns: number
    totalRules: number
    totalForensics: number
    totalModes: number
    totalDomains: number
  } | null
  isExporting: boolean
  importValidation: { valid: boolean; errors: string[] } | null

  // Actions
  loadModuleInfo: () => void
  createPack: (config: {
    name: string
    description: string
    domain?: DomainType
    modules: KnowledgeModuleSelection
    overrides?: Record<string, unknown>
  }) => void
  deletePack: (id: string) => void
  selectPack: (id: string | null) => void
  setComparisonPair: (ids: [string, string] | null) => void
  exportPack: (id: string) => string | null
  importPack: (json: string) => { valid: boolean; errors: string[] } | null
  reset: () => void
}

export const useKnowledgePackStore = create<KnowledgePackState>((set, get) => ({
  packs: [],
  selectedPackId: null,
  comparisonPair: null,
  availableModules: [],
  stats: null,
  isExporting: false,
  importValidation: null,

  loadModuleInfo: () => {
    const modules = listAvailableModules()
    const stats = getPackStats()
    set({ availableModules: modules, stats })
  },

  createPack: (config) => {
    const pack = engineCreatePack(config)
    set((state) => ({
      packs: [...state.packs, pack],
      selectedPackId: pack.id,
    }))
  },

  deletePack: (id) => {
    set((state) => {
      const newPacks = state.packs.filter((p) => p.id !== id)
      const newComparison = state.comparisonPair
        ? (state.comparisonPair[0] === id || state.comparisonPair[1] === id
            ? null
            : state.comparisonPair)
        : null
      return {
        packs: newPacks,
        selectedPackId: state.selectedPackId === id ? null : state.selectedPackId,
        comparisonPair: newComparison,
      }
    })
  },

  selectPack: (id) => {
    set({ selectedPackId: id })
  },

  setComparisonPair: (ids) => {
    set({ comparisonPair: ids })
  },

  exportPack: (id) => {
    const pack = get().packs.find((p) => p.id === id)
    if (!pack) return null
    set({ isExporting: true })
    try {
      const json = exportPackAsJSON(pack)
      return json
    } finally {
      set({ isExporting: false })
    }
  },

  importPack: (json) => {
    const result = importPackFromJSON(json)
    set({ importValidation: result.validation })
    if (result.validation.valid && result.pack) {
      set((state) => ({
        packs: [...state.packs, result.pack],
        selectedPackId: result.pack.id,
      }))
    }
    return result.validation
  },

  reset: () => {
    set({
      packs: [],
      selectedPackId: null,
      comparisonPair: null,
      isExporting: false,
      importValidation: null,
    })
  },
}))