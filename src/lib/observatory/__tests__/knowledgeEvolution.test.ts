/**
 * Tests for Knowledge Evolution Tracker (Obs-P5)
 *
 * Verifies metric-level evolution tracking: trends, drift detection,
 * summary aggregation, and French report formatting.
 */

import { describe, it, expect } from 'vitest';
import {
  getMetricEvolution,
  getAllEvolutions,
  computeEvolutionSummary,
  formatEvolutionReport,
  detectKnowledgeDrift,
} from '../knowledgeEvolution';
import { scientificRegistry } from '../../scientificRegistry';
import type { MetricEvolution } from '../knowledgeEvolution';

const VALID_TRENDS = ['improving', 'stable', 'degrading', 'insufficient_data'] as const;

describe('Knowledge Evolution Tracker (Obs-P5)', () => {
  // ─── 1. getMetricEvolution('burstiness') returns valid MetricEvolution ───
  it('getMetricEvolution("burstiness") returns valid MetricEvolution with points', () => {
    const evo = getMetricEvolution('burstiness');

    expect(evo).toBeDefined();
    expect(evo.metricId).toBe('burstiness');
    expect(Array.isArray(evo.points)).toBe(true);
    expect(evo.points.length).toBeGreaterThanOrEqual(1);
    expect(typeof evo.totalVersions).toBe('number');
    expect(typeof evo.firstVersion).toBe('string');
    expect(typeof evo.latestVersion).toBe('string');
    expect(evo.valueRange).toBeDefined();
    expect(typeof evo.valueRange.min).toBe('number');
    expect(typeof evo.valueRange.max).toBe('number');
    expect(typeof evo.valueRange.delta).toBe('number');
  });

  // ─── 2. getMetricEvolution('burstiness').points.length >= 1 ───
  it('getMetricEvolution("burstiness").points.length >= 1', () => {
    const evo = getMetricEvolution('burstiness');
    expect(evo.points.length).toBeGreaterThanOrEqual(1);
  });

  // ─── 3. getAllEvolutions() returns array with >= 20 entries ───
  it('getAllEvolutions() returns array with >= 20 entries', () => {
    const evolutions = getAllEvolutions();
    expect(Array.isArray(evolutions)).toBe(true);
    expect(evolutions.length).toBeGreaterThanOrEqual(20);
  });

  // ─── 4. Each evolution has valid trend ───
  it('each evolution has a valid trend (one of the 4 values)', () => {
    const evolutions = getAllEvolutions();
    for (const evo of evolutions) {
      expect(VALID_TRENDS).toContain(evo.trend);
    }
  });

  // ─── 5. computeEvolutionSummary() returns valid summary ───
  it('computeEvolutionSummary() returns valid summary', () => {
    const summary = computeEvolutionSummary();

    expect(summary).toBeDefined();
    expect(typeof summary.timestamp).toBe('string');
    expect(typeof summary.totalMetricsTracked).toBe('number');
    expect(summary.totalMetricsTracked).toBeGreaterThan(0);
    expect(summary.trends).toBeDefined();
    expect(typeof summary.trends.improving).toBe('number');
    expect(typeof summary.trends.stable).toBe('number');
    expect(typeof summary.trends.degrading).toBe('number');
    expect(typeof summary.trends.insufficient).toBe('number');
    expect(Array.isArray(summary.mostEvolved)).toBe(true);
    expect(Array.isArray(summary.stableMetrics)).toBe(true);
    expect(Array.isArray(summary.recentChanges)).toBe(true);
  });

  // ─── 6. Summary trends add up to totalMetricsTracked ───
  it('summary trends add up to totalMetricsTracked', () => {
    const summary = computeEvolutionSummary();
    const total =
      summary.trends.improving +
      summary.trends.stable +
      summary.trends.degrading +
      summary.trends.insufficient;
    expect(total).toBe(summary.totalMetricsTracked);
  });

  // ─── 7. formatEvolutionReport() returns non-empty string ───
  it('formatEvolutionReport() returns non-empty string', () => {
    const summary = computeEvolutionSummary();
    const report = formatEvolutionReport(summary);
    expect(typeof report).toBe('string');
    expect(report.length).toBeGreaterThan(0);
  });

  // ─── 8. Report contains "Évolution" or "Knowledge" ───
  it('report contains "Évolution" or "Knowledge"', () => {
    const summary = computeEvolutionSummary();
    const report = formatEvolutionReport(summary);
    expect(
      report.includes('Évolution') || report.includes('Knowledge'),
    ).toBe(true);
  });

  // ─── 9. detectKnowledgeDrift() returns array ───
  it('detectKnowledgeDrift() returns array', () => {
    const drifts = detectKnowledgeDrift();
    expect(Array.isArray(drifts)).toBe(true);
    // Each entry should have the right shape
    for (const d of drifts) {
      expect(typeof d.metricId).toBe('string');
      expect(typeof d.drift).toBe('number');
      expect(typeof d.direction).toBe('string');
      expect(['up', 'down']).toContain(d.direction);
    }
  });

  // ─── 10. Drift detection flags metrics with large changes ───
  it('drift detection flags metrics with large changes', () => {
    // Register a metric with a big change to guarantee at least one drift
    const metricId = '__test_drift_metric__';
    scientificRegistry.register({
      metricId,
      version: '2026.07.1',
      timestamp: new Date().toISOString(),
      value: 1.0,
      source: 'calibrated',
      rationale: 'test initial',
    });
    scientificRegistry.register({
      metricId,
      version: '2026.07.2',
      timestamp: new Date().toISOString(),
      value: 1.5, // 50% increase — well above 15% threshold
      source: 'calibrated',
      rationale: 'test updated',
    });

    const drifts = detectKnowledgeDrift(0.15);
    const found = drifts.find((d) => d.metricId === metricId);

    expect(found).toBeDefined();
    expect(found!.drift).toBeGreaterThan(0.15);
    expect(found!.direction).toBe('up');
  });
});