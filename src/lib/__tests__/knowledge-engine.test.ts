/**
 * Tests for Knowledge Pack Engine — Phase 10-11.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { importPack, validatePack, getActiveVersion, generateVersion } from '../knowledgeEngine'
import type { KnowledgePackBundle } from '../knowledgePack'

// Mock localStorage
const store: Record<string, string> = {}
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store[k] ?? null,
  setItem: (k: string, v: string) => { store[k] = v },
  removeItem: (k: string) => { delete store[k] },
  clear: () => { for (const k of Object.keys(store)) delete store[k] },
  length: 0,
  key: () => null,
})

const validBundle: KnowledgePackBundle = {
  manifest: {
    name: 'Test Pack', version: 'v2026.08', date: '2026-07-04',
    description: 'Test', checksum: 'abc123', minCompatibleVersion: '2.0.0', sizeBytes: 1024,
    contents: { metricsCount: 1, rulesCount: 2, detectorsCount: 0, thresholdsCount: 3, datasetsCount: 0, papersCount: 0, recommendationsCount: 0 },
  },
  metrics: {}, thresholds: {}, rules: {}, detectors: {}, datasets: {}, papers: {}, recommendations: {},
  migration: { fromVersion: 'v2026.07', toVersion: 'v2026.08', steps: [{ type: 'add_metric', targetId: 'testMetric', description: 'Add test metric' }] },
}

describe('Knowledge Engine', () => {
  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k]
  })

  it('generateVersion produces v2026.MM format', () => {
    expect(generateVersion(7)).toBe('v2026.07')
    expect(generateVersion()).toMatch(/^v2026\.\d{2}$/)
  })

  it('validatePack rejects invalid bundles', () => {
    const { valid, errors } = validatePack({} as KnowledgePackBundle)
    expect(valid).toBe(false)
    expect(errors.length).toBeGreaterThan(0)
  })

  it('validatePack accepts valid bundles', () => {
    const { valid } = validatePack(validBundle)
    expect(valid).toBe(true)
  })

  it('validatePack rejects incompatible version', () => {
    const bundle = JSON.parse(JSON.stringify(validBundle))
    bundle.manifest.minCompatibleVersion = '5.0.0'
    const { valid, errors } = validatePack(bundle)
    expect(valid).toBe(false)
    expect(errors.some(e => e.includes('incompatible'))).toBe(true)
  })

  it('importPack succeeds with valid bundle', () => {
    const result = importPack(validBundle)
    expect(result.success).toBe(true)
    expect(result.version).toBe('v2026.08')
  })

  it('importPack fails with invalid bundle', () => {
    const result = importPack({ manifest: undefined } as unknown as KnowledgePackBundle)
    expect(result.success).toBe(false)
  })

  it('getActiveVersion returns null when no version set', () => {
    expect(getActiveVersion()).toBeNull()
  })
})