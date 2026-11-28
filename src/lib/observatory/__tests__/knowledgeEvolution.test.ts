/**
 * Tests for Knowledge Evolution Tracker (Obs-P5)
 *
 * Verifies metric-level evolution tracking: snapshot capture,
 * summary computation, trend detection, and change enrichment.
 */

import { describe, it, expect } from 'vitest';
import {
  captureKnowledgeSnapshot,
  computeEvolutionSummary,
} from '../knowledgeEvolution';
import type {
  KnowledgeEvolutionPoint,
  EvolutionSummary,
  EvolutionTrend,
} from '../knowledgeEvolution';

const VALID_TRENDS: EvolutionTrend[] = ['expanding', 'contracting', 'stable'];

// Helper to create a KnowledgeEvolutionPoint with sensible defaults
function makePoint(overrides: Partial<KnowledgeEvolutionPoint> & { version: string }): KnowledgeEvolutionPoint {
  return {
    timestamp: new Date().toISOString(),
    patternCount: 42,
    thresholdCount: 15,
    metricCount: 8,
    changes: [],
    ...overrides,
  };
}

describe('Knowledge Evolution Tracker (Obs-P5)', () => {
  // ─── 1. captureKnowledgeSnapshot returns valid point ───
  it('captureKnowledgeSnapshot("test") returns valid KnowledgeEvolutionPoint', () => {
    const point = captureKnowledgeSnapshot('1.0.0');

    expect(point).toBeDefined();
    expect(point.version).toBe('1.0.0');
    expect(typeof point.timestamp).toBe('string');
    expect(typeof point.patternCount).toBe('number');
    expect(typeof point.thresholdCount).toBe('number');
    expect(typeof point.metricCount).toBe('number');
    expect(Array.isArray(point.changes)).toBe(true);
  });

  // ─── 2. captureKnowledgeSnapshot captures real counts from registry ───
  it('captureKnowledgeSnapshot captures real counts from registry', () => {
    const point = captureKnowledgeSnapshot('2.0.0');

    // Pattern count should be > 0 (from knowledge registry)
    expect(point.patternCount).toBeGreaterThan(0);
    // Metric count should be > 0 (from scientific registry)
    expect(point.metricCount).toBeGreaterThan(0);
  });

  // ─── 3. computeEvolutionSummary with empty array returns default ───
  it('computeEvolutionSummary([]) returns valid default summary', () => {
    const summary = computeEvolutionSummary([]);

    expect(summary).toBeDefined();
    expect(summary.totalPatterns).toBe(0);
    expect(summary.totalThresholds).toBe(0);
    expect(summary.totalMetrics).toBe(0);
    expect(summary.trend).toBe('stable');
    expect(summary.mostChangedArea).toBe('aucune');
    expect(summary.evolutionPoints).toEqual([]);
  });

  // ─── 4. computeEvolutionSummary with single point ───
  it('computeEvolutionSummary with single point reflects latest values', () => {
    const points = [makePoint({ version: '1.0.0', patternCount: 10, thresholdCount: 5, metricCount: 3 })];
    const summary = computeEvolutionSummary(points);

    expect(summary.totalPatterns).toBe(10);
    expect(summary.totalThresholds).toBe(5);
    expect(summary.totalMetrics).toBe(3);
    expect(summary.trend).toBe('stable');
    expect(summary.evolutionPoints).toHaveLength(1);
    expect(summary.evolutionPoints[0].changes).toHaveLength(0);
  });

  // ─── 5. computeEvolutionSummary detects expanding trend ───
  it('computeEvolutionSummary detects expanding trend when all counters grow', () => {
    const points = [
      makePoint({ version: '1.0.0', patternCount: 10, thresholdCount: 5, metricCount: 3 }),
      makePoint({ version: '2.0.0', patternCount: 20, thresholdCount: 10, metricCount: 6 }),
    ];
    const summary = computeEvolutionSummary(points);

    expect(summary.trend).toBe('expanding');
    expect(summary.totalPatterns).toBe(20);
    expect(summary.totalThresholds).toBe(10);
    expect(summary.totalMetrics).toBe(6);
  });

  // ─── 6. computeEvolutionSummary detects contracting trend ───
  it('computeEvolutionSummary detects contracting trend when counters shrink', () => {
    const points = [
      makePoint({ version: '1.0.0', patternCount: 20, thresholdCount: 10, metricCount: 6 }),
      makePoint({ version: '2.0.0', patternCount: 10, thresholdCount: 5, metricCount: 3 }),
    ];
    const summary = computeEvolutionSummary(points);

    expect(summary.trend).toBe('contracting');
  });

  // ─── 7. computeEvolutionSummary detects stable trend ───
  it('computeEvolutionSummary detects stable trend when counters are equal', () => {
    const points = [
      makePoint({ version: '1.0.0', patternCount: 10, thresholdCount: 5, metricCount: 3 }),
      makePoint({ version: '2.0.0', patternCount: 10, thresholdCount: 5, metricCount: 3 }),
    ];
    const summary = computeEvolutionSummary(points);

    expect(summary.trend).toBe('stable');
  });

  // ─── 8. computeEvolutionSummary enriches points with changes ───
  it('computeEvolutionSummary enriches points with detected changes', () => {
    const points = [
      makePoint({ version: '1.0.0', patternCount: 10, thresholdCount: 5, metricCount: 3 }),
      makePoint({ version: '2.0.0', patternCount: 15, thresholdCount: 7, metricCount: 3 }),
    ];
    const summary = computeEvolutionSummary(points);

    const enriched = summary.evolutionPoints;
    expect(enriched).toHaveLength(2);
    // First point has no previous → no changes
    expect(enriched[0].changes).toHaveLength(0);
    // Second point should detect pattern_added and threshold_changed
    expect(enriched[1].changes.length).toBeGreaterThanOrEqual(1);
    const changeTypes = enriched[1].changes.map(c => c.type);
    expect(changeTypes).toContain('pattern_added');
    expect(changeTypes).toContain('threshold_changed');
  });

  // ─── 9. computeEvolutionSummary identifies most changed area ───
  it('computeEvolutionSummary identifies most changed area correctly', () => {
    const points = [
      makePoint({ version: '1.0.0', patternCount: 10, thresholdCount: 5, metricCount: 3 }),
      makePoint({ version: '2.0.0', patternCount: 25, thresholdCount: 6, metricCount: 4 }),
    ];
    const summary = computeEvolutionSummary(points);

    // Patterns changed by 15, thresholds by 1, metrics by 1
    expect(summary.mostChangedArea).toBe('patterns');
  });

  // ─── 10. Summary trend is always one of valid trends ───
  it('summary trend is always a valid EvolutionTrend value', () => {
    const testCases = [
      [makePoint({ version: '1.0.0', patternCount: 10, thresholdCount: 5, metricCount: 3 })],
      [
        makePoint({ version: '1.0.0', patternCount: 10, thresholdCount: 5, metricCount: 3 }),
        makePoint({ version: '2.0.0', patternCount: 15, thresholdCount: 5, metricCount: 3 }),
      ],
      [
        makePoint({ version: '1.0.0', patternCount: 10, thresholdCount: 5, metricCount: 3 }),
        makePoint({ version: '2.0.0', patternCount: 5, thresholdCount: 5, metricCount: 3 }),
      ],
      [] as KnowledgeEvolutionPoint[],
    ];

    for (const points of testCases) {
      const summary = computeEvolutionSummary(points);
      expect(VALID_TRENDS).toContain(summary.trend);
    }
  });
});