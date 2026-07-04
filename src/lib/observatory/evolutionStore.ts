/**
 * Evolution Store — Aggregates knowledge evolution data for the dashboard UI.
 *
 * Combines computeEvolutionSummary(), detectKnowledgeDrift(), and getAllEvolutions()
 * into a single EvolutionDashboardData structure, enriched with per-metric
 * interestingness sorting and drift annotation.
 */

import type { EvolutionSummary, MetricEvolution } from './knowledgeEvolution';
import {
  computeEvolutionSummary,
  detectKnowledgeDrift,
  getAllEvolutions,
} from './knowledgeEvolution';

// ===========================================================================
// Types
// ===========================================================================

export interface EvolutionDashboardData {
  timestamp: string;
  summary: EvolutionSummary;
  driftAlerts: Array<{ metricId: string; drift: number; direction: string }>;
  topEvolutions: TopEvolutionMetric[];
  driftThreshold: number;
}

export interface TopEvolutionMetric {
  metricId: string;
  label: string;
  trend: 'improving' | 'stable' | 'degrading' | 'insufficient_data';
  totalVersions: number;
  valueRange: { min: number; max: number; delta: number };
  latestValue: number;
  timeline: Array<{ version: string; timestamp: string; value: number }>;
  isDrifting: boolean;
  driftMagnitude: number;
}

// ===========================================================================
// Interestingness sort key
// ===========================================================================

/**
 * Returns a numeric sort key such that higher = more "interesting".
 * Degrading metrics are most interesting, then improving, then by
 * totalVersions (descending), then by delta (descending).
 */
function interestingnessKey(evo: MetricEvolution): number {
  const trendRank: Record<string, number> = {
    degrading: 300,
    improving: 200,
    stable: 100,
    insufficient_data: 0,
  };
  const base = trendRank[evo.trend] ?? 0;
  // Add totalVersions as a tie-breaker (scale to avoid overlap)
  const versionBonus = evo.totalVersions * 0.001;
  // Add delta as a secondary tie-breaker
  const deltaBonus = evo.valueRange.delta * 0.000001;
  return base + versionBonus + deltaBonus;
}

// ===========================================================================
// Main entry point
// ===========================================================================

export function getEvolutionDashboardData(threshold?: number): EvolutionDashboardData {
  const actualThreshold = threshold ?? 0.15;

  const summary = computeEvolutionSummary();
  const driftAlerts = detectKnowledgeDrift(actualThreshold);
  const allEvolutions = getAllEvolutions();

  // Build a lookup for drift info
  const driftMap = new Map<
    string,
    { metricId: string; drift: number; direction: string }
  >();
  for (const alert of driftAlerts) {
    driftMap.set(alert.metricId, alert);
  }

  // Sort by interestingness (highest first) and take top 12
  const sorted = [...allEvolutions].sort(
    (a, b) => interestingnessKey(b) - interestingnessKey(a),
  );
  const topEvolutions: TopEvolutionMetric[] = sorted.slice(0, 12).map((evo) => {
    const driftInfo = driftMap.get(evo.metricId);
    const latestPoint =
      evo.points.length > 0 ? evo.points[evo.points.length - 1] : null;

    return {
      metricId: evo.metricId,
      label: evo.label,
      trend: evo.trend,
      totalVersions: evo.totalVersions,
      valueRange: evo.valueRange,
      latestValue: latestPoint?.value ?? 0,
      timeline: evo.points.map((p) => ({
        version: p.version,
        timestamp: p.timestamp,
        value: p.value,
      })),
      isDrifting: driftInfo !== undefined,
      driftMagnitude: driftInfo?.drift ?? 0,
    };
  });

  return {
    timestamp: summary.timestamp,
    summary,
    driftAlerts,
    topEvolutions,
    driftThreshold: actualThreshold,
  };
}