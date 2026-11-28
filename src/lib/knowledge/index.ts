/**
 * Knowledge — Barrel Export
 *
 * API publique du système de Knowledge Packs.
 */

export {
  createPack,
  exportPackAsJSON,
  importPackFromJSON,
  comparePacks,
  listAvailableModules,
  getPackStats,
  applyOverrides,
} from './knowledgePackEngine'

export type {
  KnowledgePack,
  KnowledgeModuleSelection,
  PackDiffResult,
  ModuleInfo,
  PackStats,
} from './knowledgePackEngine'