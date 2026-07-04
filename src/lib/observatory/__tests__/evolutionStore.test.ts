/**
 * Tests for evolutionStore.ts — Evolution Dashboard Data aggregation.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getEvolutionDashboardData } from '../evolutionStore';
import * as knowledgeEvolution from '../knowledgeEvolution';
import {
  computeEvolutionSummary,
  detectKnowledgeDrift,
  getAllEvolutions,
} from '../knowledgeEvolution';
import type { EvolutionSummary, MetricEvolution } from '../knowledgeEvolution';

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
    // The timestamps may differ by microseconds; compare fields directly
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
    if (data.topEvolutions.length < 2) return; // not enough to check ordering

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

      // If same trend rank, check secondary criteria (totalVersions desc, then delta desc)
      if (prevRank === currRank) {
        // totalVersions should be >= for same trend rank
        if (prev.totalVersions === curr.totalVersions) {
          // delta should be >=
          expect(prev.valueRange.delta).toBeGreaterThanOrEqual(curr.valueRange.delta);
        } else {
          expect(prev.totalVersions).toBeGreaterThanOrEqual(curr.totalVersions);
        }
      } else {
        // Higher trend rank should come first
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
    const spyAll = vi.spyOn(knowledgeEvolution, 'getAllEvolutions').mockReturnValue([]);
    const spySummary = vi.spyOn(knowledgeEvolution, 'computeEvolutionSummary').mockReturnValue({
      timestamp: new Date().toISOString(),
      totalMetricsTracked: 0,
      trends: { improving: 0, stable: 0, degrading: 0, insufficient: 0 },
      mostEvolved: [],
      stableMetrics: [],
      recentChanges: [],
    } satisfies EvolutionSummary);
    const spyDrift = vi.spyOn(knowledgeEvolution, 'detectKnowledgeDrift').mockReturnValue([]);

    const data = getEvolutionDashboardData();
    expect(data.topEvolutions).toHaveLength(0);
    expect(data.driftAlerts).toHaveLength(0);
    expect(data.summary.totalMetricsTracked).toBe(0);

    spyAll.mockRestore();
    spySummary.mockRestore();
    spyDrift.mockRestore();
  });

  // ─── 12. topEvolutions label matches metricId when no custom label ───
  it('topEvolutions label matches metricId when no custom label', () => {
    const allEvolutions = getAllEvolutions();
    if (allEvolutions.length === 0) return;

    const data = getEvolutionDashboardData();
    // The underlying getMetricEvolution sets label = metricId, so they should match
    const evolutionMap = new Map(allEvolutions.map((e) => [e.metricId, e]));

    for (const evo of data.topEvolutions) {
      const source = evolutionMap.get(evo.metricId);
      if (source) {
        expect(evo.label).toBe(source.label);
      }
    }
  });
});