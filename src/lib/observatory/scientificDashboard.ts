/**
 * Observatory Phase 4: Scientific Dashboard
 *
 * Provides aggregated data for the Innovation Center's Scientific Dashboard.
 * All data is computed from benchmark history — no external dependencies.
 */

import type { V3BenchmarkResult, V3CorpusManifest } from "./corpusSchema";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface DashboardSnapshot {
  timestamp: string;
  version: string;
  overall: {
    f1Score: number;
    precision: number;
    recall: number;
    indeterminateRate: number;
    totalSamples: number;
  };
  byLLM: Record<string, { f1: number; precision: number; recall: number; samples: number }>;
  byDomain: Record<string, { f1: number; precision: number; recall: number; samples: number }>;
  byLength: Record<string, { f1: number; precision: number; recall: number; samples: number }>;
  metricsTimeline: Array<{ version: string; timestamp: string; f1: number }>;
  topRegressions: Array<{ metric: string; delta: number; versions: string[] }>;
}

export interface MetricDelta {
  metric: string;
  before: number;
  after: number;
  delta: number;
}

// ---------------------------------------------------------------------------
// Core
// ---------------------------------------------------------------------------

/**
 * Génère un instantané complet du tableau de bord scientifique.
 *
 * Agrège les métriques par LLM, domaine et longueur à partir de
 * l'historique des benchmarks et des manifestes de corpus.
 */
export function generateDashboardSnapshot(
  benchmarkHistory: V3BenchmarkResult[],
  manifests: V3CorpusManifest[],
): DashboardSnapshot {
  const now = new Date().toISOString();

  // Si aucun historique, retourner un instantané vide
  if (benchmarkHistory.length === 0) {
    return {
      timestamp: now,
      version: "inconnue",
      overall: { f1Score: 0, precision: 0, recall: 0, indeterminateRate: 0, totalSamples: 0 },
      byLLM: {},
      byDomain: {},
      byLength: {},
      metricsTimeline: [],
      topRegressions: [],
    };
  }

  const latest = benchmarkHistory[benchmarkHistory.length - 1];

  // Estimer totalSamples depuis les manifestes
  const totalSamples = manifests.reduce((sum, m) => sum + (m.stats?.totalSamples ?? 0), 0);

  // Agréger par LLM : regrouper les résultats par corpusId et extraire la source
  const byLLM: Record<string, { f1: number; precision: number; recall: number; samples: number }> = {};
  for (const result of benchmarkHistory) {
    // Chercher le manifeste correspondant pour obtenir la source/type
    const manifest = manifests.find(m => m.id === result.corpusId);
    const llmKey = manifest?.source ?? result.corpusId;
    if (!byLLM[llmKey]) {
      byLLM[llmKey] = { f1: 0, precision: 0, recall: 0, samples: 0 };
    }
    // Pour le dernier résultat par LLM, prendre ses métriques
    byLLM[llmKey] = {
      f1: result.metrics.f1Score,
      precision: result.metrics.precision,
      recall: result.metrics.recall,
      samples: manifest?.stats?.totalSamples ?? 0,
    };
  }

  // Agréger par domaine (des résultats par-domaine)
  const byDomain: Record<string, { f1: number; precision: number; recall: number; samples: number }> = {};
  if (latest.perDomainMetrics) {
    for (const [domain, metrics] of Object.entries(latest.perDomainMetrics)) {
      byDomain[domain] = {
        f1: metrics.f1Score,
        precision: metrics.precision,
        recall: metrics.recall,
        samples: 0,
      };
    }
  }

  // Agréger par longueur
  const byLength: Record<string, { f1: number; precision: number; recall: number; samples: number }> = {};
  if (latest.perLengthMetrics) {
    for (const [length, metrics] of Object.entries(latest.perLengthMetrics)) {
      byLength[length] = {
        f1: metrics.f1Score,
        precision: metrics.precision,
        recall: metrics.recall,
        samples: 0,
      };
    }
  }

  // Construire la timeline F1
  const metricsTimeline = benchmarkHistory.map((r) => ({
    version: r.version,
    timestamp: r.timestamp,
    f1: r.metrics.f1Score,
  }));

  // Identifier les régressions principales
  const topRegressions = computeTopRegressions(benchmarkHistory);

  return {
    timestamp: now,
    version: latest.version,
    overall: {
      f1Score: latest.metrics.f1Score,
      precision: latest.metrics.precision,
      recall: latest.metrics.recall,
      indeterminateRate: latest.metrics.indeterminateRate,
      totalSamples,
    },
    byLLM,
    byDomain,
    byLength,
    metricsTimeline,
    topRegressions,
  };
}

/**
 * Calcule les principales régressions entre la version actuelle et la précédente.
 */
function computeTopRegressions(
  history: V3BenchmarkResult[],
): Array<{ metric: string; delta: number; versions: string[] }> {
  if (history.length < 2) return [];

  const prev = history[history.length - 2];
  const curr = history[history.length - 1];
  const results: Array<{ metric: string; delta: number; versions: string[] }> = [];

  const metrics = ["f1Score", "precision", "recall", "accuracy"] as const;
  for (const metric of metrics) {
    const before = prev.metrics[metric] ?? 0;
    const after = curr.metrics[metric] ?? 0;
    const delta = before > 0 ? ((after - before) / before) * 100 : 0;

    if (delta < 0) {
      results.push({
        metric,
        delta: Math.round(delta * 100) / 100,
        versions: [prev.version, curr.version],
      });
    }
  }

  // Trier par delta (le plus négatif en premier)
  results.sort((a, b) => a.delta - b.delta);

  return results;
}

/**
 * Compare deux instantanés du tableau de bord et retourne les différences.
 */
export function compareSnapshots(
  before: DashboardSnapshot,
  after: DashboardSnapshot,
): MetricDelta[] {
  const diffs: MetricDelta[] = [];

  // Comparer les métriques globales
  const overallMetrics = [
    { key: "F1 global", get: (s: DashboardSnapshot) => s.overall.f1Score },
    { key: "Précision globale", get: (s: DashboardSnapshot) => s.overall.precision },
    { key: "Rappel global", get: (s: DashboardSnapshot) => s.overall.recall },
    { key: "Taux indéterminé", get: (s: DashboardSnapshot) => s.overall.indeterminateRate },
  ];

  for (const m of overallMetrics) {
    const beforeVal = m.get(before);
    const afterVal = m.get(after);
    const delta = afterVal - beforeVal;
    diffs.push({
      metric: m.key,
      before: Math.round(beforeVal * 10000) / 10000,
      after: Math.round(afterVal * 10000) / 10000,
      delta: Math.round(delta * 10000) / 10000,
    });
  }

  return diffs;
}

/**
 * Formate un résumé du tableau de bord en français.
 */
export function formatDashboardSummary(snapshot: DashboardSnapshot): string {
  const lines: string[] = [];

  lines.push("══════════════════════════════════════════");
  lines.push("  Tableau de Bord Scientifique — UnRobot");
  lines.push("══════════════════════════════════════════");
  lines.push(`  Version     : ${snapshot.version}`);
  lines.push(`  Date        : ${snapshot.timestamp}`);
  lines.push("──────────────────────────────────────────");
  lines.push("  Métriques globales :");
  lines.push(`    F1              : ${(snapshot.overall.f1Score * 100).toFixed(2)}%`);
  lines.push(`    Précision       : ${(snapshot.overall.precision * 100).toFixed(2)}%`);
  lines.push(`    Rappel          : ${(snapshot.overall.recall * 100).toFixed(2)}%`);
  lines.push(`    Taux indét.     : ${(snapshot.overall.indeterminateRate * 100).toFixed(2)}%`);
  lines.push("──────────────────────────────────────────");

  if (Object.keys(snapshot.byDomain).length > 0) {
    lines.push("  Par domaine :");
    for (const [domain, m] of Object.entries(snapshot.byDomain)) {
      lines.push(`    ${domain} : F1=${(m.f1 * 100).toFixed(1)}% P=${(m.precision * 100).toFixed(1)}% R=${(m.recall * 100).toFixed(1)}%`);
    }
    lines.push("──────────────────────────────────────────");
  }

  if (Object.keys(snapshot.byLength).length > 0) {
    lines.push("  Par longueur :");
    for (const [len, m] of Object.entries(snapshot.byLength)) {
      lines.push(`    ${len} : F1=${(m.f1 * 100).toFixed(1)}% P=${(m.precision * 100).toFixed(1)}% R=${(m.recall * 100).toFixed(1)}%`);
    }
    lines.push("──────────────────────────────────────────");
  }

  if (snapshot.topRegressions.length > 0) {
    lines.push(`  Régressions (${snapshot.topRegressions.length}) :`);
    for (const r of snapshot.topRegressions) {
      lines.push(`    ${r.metric} : ${r.delta}% (${r.versions.join(" → ")})`);
    }
  } else {
    lines.push("  Aucune régression détectée.");
  }

  lines.push("══════════════════════════════════════════");

  return lines.join("\n");
}