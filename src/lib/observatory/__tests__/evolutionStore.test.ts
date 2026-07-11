/**
 * Tests for evolutionStore.ts — Evolution Dashboard Data aggregation.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// ── Types used by the test (not exported from source) ───────────────────

interface EvolutionPoint {
  version: string;
  timestamp: string;
  value: number;
}

interface MetricEvolution {
  metricId: string;
  label: string;
  points: EvolutionPoint[];
  trend: 'improving' | 'stable' | 'degrading' | 'insufficient_data';
  totalVersions: number;
  firstVersion: string;
  latestVersion: string;
  valueRange: { min: number; max: number; delta: number };
}

interface EvolutionSummary {
  timestamp: string;
  totalMetricsTracked: number;
  trends: { improving: number; stable: number; degrading: number; insufficient: number };
  mostEvolved: string[];
  stableMetrics: string[];
  recentChanges: Array<{ metricId: string; direction: string; delta: number }>;
}

// ── Mock data & functions (hoisted for vi.mock) ────────────────────────

const { mockState } = vi.hoisted(() => {
  const metricIds = Array.from({ length: 25 }, (_, i) => `metric_${i}`);

  const defaultEvolutions: MetricEvolution[] = metricIds.map((id, i) => ({
    metricId: id,
    label: id,
    points: [
      { version: '2026.07.0', timestamp: '2026-01-01T00:00:00Z', value: 50 },
      { version: '2026.07.1', timestamp: '2026-02-01T00:00:00Z', value: 50 + i },
    ],
    trend: 'stable' as const,
    totalVersions: 2,
    firstVersion: '2026.07.0',
    latestVersion: '2026.07.1',
    valueRange: { min: 50, max: 50 + i, delta: i },
  }));

  const defaultSummary: EvolutionSummary = {
    timestamp: new Date().toISOString(),
    totalMetricsTracked: metricIds.length,
    trends: { improving: 0, stable: metricIds.length, degrading: 0, insufficient: 0 },
    mostEvolved: [],
    stableMetrics: metricIds,
    recentChanges: [],
  };

  return {
    mockState: {
      defaultEvolutions,
      defaultSummary,
      getAllEvolutions: vi.fn((): MetricEvolution[] => [...defaultEvolutions]),
      computeEvolutionSummary: vi.fn((): EvolutionSummary => ({ ...defaultSummary, timestamp: new Date().toISOString() })),
      detectKnowledgeDrift: vi.fn((_threshold?: number) => [] as Array<{ metricId: string; drift: number; direction: string }>),
      resetMocks: () => {
        mockState.getAllEvolutions.mockImplementation((): MetricEvolution[] => [...defaultEvolutions]);
        mockState.computeEvolutionSummary.mockImplementation((): EvolutionSummary => ({ ...defaultSummary, timestamp: new Date().toISOString() }));
        mockState.detectKnowledgeDrift.mockImplementation((_threshold?: number) => []);
      },
    },
  };
});

// ── Mock the knowledgeEvolution module ──────────────────────────────────

vi.mock('../knowledgeEvolution', () => ({
  computeEvolutionSummary: mockState.computeEvolutionSummary,
  detectKnowledgeDrift: mockState.detectKnowledgeDrift,
  getAllEvolutions: mockState.getAllEvolutions,
}));

// ── Imports (resolved after mock is in place) ───────────────────────────

import { getEvolutionDashboardData } from '../evolutionStore';
import * as knowledgeEvolution from '../knowledgeEvolution';
import {
  computeEvolutionSummary,
  detectKnowledgeDrift,
  getAllEvolutions,
} from '../knowledgeEvolution';

// ===========================================================================
// Helpers
// ===========================================================================

function makeEvolution(overrides: Partial<MetricEvolution> & { metricId: string }): MetricEvolution {
  return {
    label: overrides.metricId,
    points: [],
    trend: 'stable',
    totalVersions: 0,
    firstVersion: '',
    latestVersion: '',
    valueRange: { min: 0, max: 0, delta: 0 },
    ...overrides,
  };
}

// ===========================================================================
// Tests
// ===========================================================================

describe('getEvolutionDashboardData', () => {
  beforeEach(() => {
    mockState.resetMocks();
  });

  // ─── 1. Returns all expected fields ───
  it('returns all expected fields', () => {
    const data = getEvolutionDashboardData();
    expect(data).toBeDefined();
    expect(typeof data.timestamp).toBe('string');
    expect(data.summary).toBeDefined();
    expect(Array.isArray(data.driftAlerts)).toBe(true);
    expect(Array.isArray(data.topEvolutions)).toBe(true);
    expect(typeof data.driftThreshold).toBe('number');
  });

  // ─── 2. Summary matches computeEvolutionSummary output ───
  it('summary matches computeEvolutionSummary output', () => {
    const expectedSummary = computeEvolutionSummary();
    const data = getEvolutionDashboardData();
    expect(data.summary.totalMetricsTracked).toBe(expectedSummary.totalMetricsTracked);
    expect(data.summary.trends).toEqual(expectedSummary.trends);
    expect(data.summary.mostEvolved).toEqual(expectedSummary.mostEvolved);
    expect(data.summary.stableMetrics).toEqual(expectedSummary.stableMetrics);
    expect(data.summary.recentChanges).toEqual(expectedSummary.recentChanges);
  });

  // ─── 3. driftAlerts match detectKnowledgeDrift output ───
  it('driftAlerts match detectKnowledgeDrift output', () => {
    const expectedDrifts = detectKnowledgeDrift(0.15);
    const data = getEvolutionDashboardData(0.15);
    expect(data.driftAlerts).toEqual(expectedDrifts);
  });

  // ─── 4. topEvolutions has max 12 entries ───
  it('topEvolutions has max 12 entries', () => {
    const data = getEvolutionDashboardData();
    expect(data.topEvolutions.length).toBeLessThanOrEqual(12);
  });

  // ─── 5. topEvolutions are sorted by interestingness (degrading first) ───
  it('topEvolutions are sorted by interestingness (degrading first)', () => {
    const data = getEvolutionDashboardData();
    if (data.topEvolutions.length < 2) return;

    const trendRank: Record<string, number> = {
      degrading: 3,
      improving: 2,
      stable: 1,
      insufficient_data: 0,
    };

    for (let i = 1; i < data.topEvolutions.length; i++) {
      const prev = data.topEvolutions[i - 1];
      const curr = data.topEvolutions[i];
      const prevRank = trendRank[prev.trend] ?? 0;
      const currRank = trendRank[curr.trend] ?? 0;

      if (prevRank === currRank) {
        if (prev.totalVersions === curr.totalVersions) {
          expect(prev.valueRange.delta).toBeGreaterThanOrEqual(curr.valueRange.delta);
        } else {
          expect(prev.totalVersions).toBeGreaterThanOrEqual(curr.totalVersions);
        }
      } else {
        expect(prevRank).toBeGreaterThanOrEqual(currRank);
      }
    }
  });

  // ─── 6. isDrifting is true only for metrics in driftAlerts ───
  it('isDrifting is true only for metrics in driftAlerts', () => {
    const data = getEvolutionDashboardData();
    const driftingIds = new Set(data.driftAlerts.map((d) => d.metricId));

    for (const evo of data.topEvolutions) {
      if (evo.isDrifting) {
        expect(driftingIds.has(evo.metricId)).toBe(true);
      } else {
        expect(driftingIds.has(evo.metricId)).toBe(false);
      }
    }
  });

  // ─── 7. driftMagnitude is 0 for non-drifting metrics ───
  it('driftMagnitude is 0 for non-drifting metrics', () => {
    const data = getEvolutionDashboardData();
    for (const evo of data.topEvolutions) {
      if (!evo.isDrifting) {
        expect(evo.driftMagnitude).toBe(0);
      }
    }
  });

  // ─── 8. timeline has correct data from EvolutionPoint[] ───
  it('timeline has correct data from EvolutionPoint[]', () => {
    const data = getEvolutionDashboardData();
    const allEvolutions = getAllEvolutions();
    const evolutionMap = new Map(allEvolutions.map((e) => [e.metricId, e]));

    for (const evo of data.topEvolutions) {
      const source = evolutionMap.get(evo.metricId);
      if (!source || source.points.length === 0) continue;

      expect(evo.timeline.length).toBe(source.points.length);
      for (let i = 0; i < source.points.length; i++) {
        expect(evo.timeline[i].version).toBe(source.points[i].version);
        expect(evo.timeline[i].timestamp).toBe(source.points[i].timestamp);
        expect(evo.timeline[i].value).toBeCloseTo(source.points[i].value, 10);
      }
    }
  });

  // ─── 9. Default threshold is 0.15 ───
  it('default threshold is 0.15', () => {
    const data = getEvolutionDashboardData();
    expect(data.driftThreshold).toBe(0.15);
  });

  // ─── 10. Custom threshold is passed through ───
  it('custom threshold is passed through', () => {
    const data = getEvolutionDashboardData(0.3);
    expect(data.driftThreshold).toBe(0.3);
  });

  // ─── 11. Works with empty registry (no evolutions) ───
  it('works with empty registry (no evolutions)', () => {
    getAllEvolutions.mockReturnValueOnce([]);
    computeEvolutionSummary.mockReturnValueOnce({
      timestamp: new Date().toISOString(),
      totalMetricsTracked: 0,
      trends: { improving: 0, stable: 0, degrading: 0, insufficient: 0 },
      mostEvolved: [],
      stableMetrics: [],
      recentChanges: [],
    } satisfies EvolutionSummary);
    detectKnowledgeDrift.mockReturnValueOnce([]);

    const data = getEvolutionDashboardData();
    expect(data.topEvolutions).toHaveLength(0);
    expect(data.driftAlerts).toHaveLength(0);
    expect(data.summary.totalMetricsTracked).toBe(0);
  });

  // ─── 12. topEvolutions label matches metricId when no custom label ───
  it('topEvolutions label matches metricId when no custom label', () => {
    const allEvolutions = getAllEvolutions();
    if (allEvolutions.length === 0) return;

    const data = getEvolutionDashboardData();
    const evolutionMap = new Map(allEvolutions.map((e) => [e.metricId, e]));

    for (const evo of data.topEvolutions) {
      const source = evolutionMap.get(evo.metricId);
      if (source) {
        expect(evo.label).toBe(source.label);
      }
    }
  });
});