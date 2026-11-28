/**
 * Vague 3 — Observatory Store
 *
 * Gestion de l'historique des benchmarks et détection de régressions.
 * Fournit un rapport de régression lisible en français.
 */

import type { V3BenchmarkResult } from "./corpusSchema";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface RegressionReport {
  version: string;
  timestamp: string;
  baselines: Record<string, number>; // metric name → threshold
  current: Record<string, number>;   // metric name → current value
  regressions: Array<{
    metric: string;
    baseline: number;
    current: number;
    delta: number;
    severity: "critical" | "warning";
  }>;
  status: "pass" | "fail"; // fail if any critical regression
}

// ---------------------------------------------------------------------------
// Metrics to monitor
// ---------------------------------------------------------------------------

const MONITORED_METRICS = ["f1Score", "precision", "recall", "accuracy"] as const;

// ---------------------------------------------------------------------------
// Core
// ---------------------------------------------------------------------------

/**
 * Détecte les régressions entre les deux derniers benchmarks de l'historique.
 * `maxF1Drop` est le seuil en pourcentage (ex: 2.0 = baisse de 2% max autorisée).
 *
 * Le rapport compare le dernier résultat avec l'avant-dernier.
 * Si l'historique contient moins de 2 résultats, retourne un rapport sans régression.
 */
export function detectRegressions(
  benchmarkHistory: V3BenchmarkResult[],
  maxF1Drop = 2.0,
): RegressionReport {
  const now = new Date().toISOString();
  const currentVersion = benchmarkHistory.length > 0
    ? benchmarkHistory[benchmarkHistory.length - 1].version
    : "inconnue";

  // Default: no regressions
  const emptyReport: RegressionReport = {
    version: currentVersion,
    timestamp: now,
    baselines: {},
    current: {},
    regressions: [],
    status: "pass",
  };

  if (benchmarkHistory.length < 2) {
    return emptyReport;
  }

  const baseline = benchmarkHistory[benchmarkHistory.length - 2];
  const current = benchmarkHistory[benchmarkHistory.length - 1];

  const baselines: Record<string, number> = {};
  const currentValues: Record<string, number> = {};
  const regressions: RegressionReport["regressions"] = [];
  let hasCritical = false;

  for (const metric of MONITORED_METRICS) {
    const baseVal = baseline.metrics[metric] ?? 0;
    const curVal = current.metrics[metric] ?? 0;
    baselines[metric] = baseVal;
    currentValues[metric] = curVal;

    // Compute percentage drop
    const drop = baseVal > 0 ? ((baseVal - curVal) / baseVal) * 100 : 0;

    if (drop > 0) {
      // Determine severity based on maxF1Drop threshold
      // For f1Score, use maxF1Drop directly
      // For other metrics, use 1.5x the threshold
      let threshold: number;
      if (metric === "f1Score") {
        threshold = maxF1Drop;
      } else {
        threshold = maxF1Drop * 1.5;
      }

      const severity: "critical" | "warning" = drop >= threshold ? "critical" : "warning";
      if (severity === "critical") hasCritical = true;

      regressions.push({
        metric,
        baseline: Math.round(baseVal * 10000) / 10000,
        current: Math.round(curVal * 10000) / 10000,
        delta: Math.round(drop * 100) / 100, // percentage with 2 decimals
        severity,
      });
    }
  }

  return {
    version: currentVersion,
    timestamp: now,
    baselines,
    current: currentValues,
    regressions,
    status: hasCritical ? "fail" : "pass",
  };
}

/**
 * Formate un rapport de régression lisible en français.
 */
export function formatRegressionReport(report: RegressionReport): string {
  const lines: string[] = [];

  lines.push(`══════════════════════════════════════════`);
  lines.push(`  Rapport de Régression — UnRobot Observatory`);
  lines.push(`══════════════════════════════════════════`);
  lines.push(`  Version  : ${report.version}`);
  lines.push(`  Date     : ${report.timestamp}`);
  lines.push(`  Statut   : ${report.status === "pass" ? "✅ PASS" : "❌ FAIL"}`);
  lines.push(`──────────────────────────────────────────`);

  if (report.regressions.length === 0) {
    lines.push(`  Aucune régression détectée.`);
  } else {
    lines.push(`  Régressions détectées (${report.regressions.length}) :`);
    lines.push(``);

    for (const r of report.regressions) {
      const icon = r.severity === "critical" ? "🔴" : "🟡";
      lines.push(`  ${icon} ${r.metric}`);
      lines.push(`     Référence  : ${(r.baseline * 100).toFixed(2)}%`);
      lines.push(`     Actuel     : ${(r.current * 100).toFixed(2)}%`);
      lines.push(`     Variation  : -${r.delta}%`);
      lines.push(`     Sévérité   : ${r.severity === "critical" ? "CRITIQUE" : "AVERTISSEMENT"}`);
      lines.push(``);
    }
  }

  lines.push(`──────────────────────────────────────────`);
  lines.push(`  Métriques de référence :`);
  for (const [metric, value] of Object.entries(report.baselines)) {
    lines.push(`    ${metric} : ${(value * 100).toFixed(2)}%`);
  }
  lines.push(`  Métriques actuelles :`);
  for (const [metric, value] of Object.entries(report.current)) {
    lines.push(`    ${metric} : ${(value * 100).toFixed(2)}%`);
  }
  lines.push(`══════════════════════════════════════════`);

  return lines.join("\n");
}