/**
 * Observatory Phase 5: Knowledge Evolution
 *
 * Tracks how UnRobot's linguistic knowledge (patterns, thresholds, weights)
 * evolves over time. Uses the Scientific Registry to extract versioned data.
 */

import { scientificRegistry } from "../scientificRegistry";
import { knowledge } from "../knowledge/registry";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type ChangeType =
  | "pattern_added"
  | "pattern_removed"
  | "threshold_changed"
  | "weight_changed";

export interface KnowledgeChange {
  type: ChangeType;
  target: string;
  before?: string | number;
  after?: string | number;
}

export interface KnowledgeEvolutionPoint {
  version: string;
  timestamp: string;
  patternCount: number;
  thresholdCount: number;
  metricCount: number;
  changes: KnowledgeChange[];
}

export type EvolutionTrend = "expanding" | "contracting" | "stable";

export interface EvolutionSummary {
  totalPatterns: number;
  totalThresholds: number;
  totalMetrics: number;
  evolutionPoints: KnowledgeEvolutionPoint[];
  trend: EvolutionTrend;
  mostChangedArea: string;
}

// ---------------------------------------------------------------------------
// Core
// ---------------------------------------------------------------------------

/**
 * Capture un instantané de l'état actuel des connaissances linguistiques.
 * Extrait les compteurs de patterns, seuils et métriques du registre scientifique.
 */
export function captureKnowledgeSnapshot(version: string): KnowledgeEvolutionPoint {
  const timestamp = new Date().toISOString();

  // Compter les patterns (FR + EN + structurels)
  const patterns = knowledge.patterns();
  const patternCount = patterns.length;

  // Compter les métriques enregistrées dans le registre
  const registry = scientificRegistry.exportRegistry();
  const metricCount = Object.keys(registry).length;

  // Compter les seuils (tous les patterns qui ont un historique de seuils)
  let thresholdCount = 0;
  for (const mod of Object.values(registry)) {
    if (mod.length > 0) {
      thresholdCount++;
    }
  }

  // Détecter les changements par rapport au point d'évolution précédent
  // (pas de comparaison ici — les changements sont déterminés par computeEvolutionSummary)
  return {
    version,
    timestamp,
    patternCount,
    thresholdCount,
    metricCount,
    changes: [],
  };
}

/**
 * Analyse la tendance d'évolution et identifie le domaine le plus modifié.
 *
 * Compare les points d'évolution consécutifs pour détecter :
 * - L'ajout/suppression de patterns
 * - Les modifications de seuils
 * - Les modifications de poids
 */
export function computeEvolutionSummary(points: KnowledgeEvolutionPoint[]): EvolutionSummary {
  if (points.length === 0) {
    return {
      totalPatterns: 0,
      totalThresholds: 0,
      totalMetrics: 0,
      evolutionPoints: [],
      trend: "stable",
      mostChangedArea: "aucune",
    };
  }

  // Dernier point
  const latest = points[points.length - 1];

  // Enrichir les points avec les changements détectés
  const enrichedPoints: KnowledgeEvolutionPoint[] = [];
  let totalWeightChanges = 0;
  let totalThresholdChanges = 0;
  let totalPatternChanges = 0;

  for (let i = 0; i < points.length; i++) {
    const point = { ...points[i], changes: [] as KnowledgeChange[] };

    if (i > 0) {
      const prev = points[i - 1];

      // Changement de nombre de patterns
      if (point.patternCount !== prev.patternCount) {
        const diff = point.patternCount - prev.patternCount;
        point.changes.push({
          type: diff > 0 ? "pattern_added" : "pattern_removed",
          target: "patterns",
          before: prev.patternCount,
          after: point.patternCount,
        });
        totalPatternChanges += Math.abs(diff);
      }

      // Changement de nombre de seuils
      if (point.thresholdCount !== prev.thresholdCount) {
        point.changes.push({
          type: "threshold_changed",
          target: "thresholds",
          before: prev.thresholdCount,
          after: point.thresholdCount,
        });
        totalThresholdChanges += Math.abs(point.thresholdCount - prev.thresholdCount);
      }

      // Changement de nombre de métriques
      if (point.metricCount !== prev.metricCount) {
        point.changes.push({
          type: "weight_changed",
          target: "metrics",
          before: prev.metricCount,
          after: point.metricCount,
        });
        totalWeightChanges += Math.abs(point.metricCount - prev.metricCount);
      }
    }

    enrichedPoints.push(point);
  }

  // Déterminer la tendance
  let trend: EvolutionTrend = "stable";
  if (points.length >= 2) {
    const first = points[0];
    const last = points[points.length - 1];

    const totalGrowth = (last.patternCount - first.patternCount) +
      (last.thresholdCount - first.thresholdCount) +
      (last.metricCount - first.metricCount);

    if (totalGrowth > 0) {
      trend = "expanding";
    } else if (totalGrowth < 0) {
      trend = "contracting";
    }
  }

  // Identifier le domaine le plus modifié
  const areaChanges: Record<string, number> = {
    patterns: totalPatternChanges,
    seuils: totalThresholdChanges,
    poids: totalWeightChanges,
  };

  let mostChangedArea = "aucune";
  let maxChange = 0;
  for (const [area, count] of Object.entries(areaChanges)) {
    if (count > maxChange) {
      maxChange = count;
      mostChangedArea = area;
    }
  }

  return {
    totalPatterns: latest.patternCount,
    totalThresholds: latest.thresholdCount,
    totalMetrics: latest.metricCount,
    evolutionPoints: enrichedPoints,
    trend,
    mostChangedArea,
  };
}