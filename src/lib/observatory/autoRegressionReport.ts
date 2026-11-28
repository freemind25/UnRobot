/**
 * Observatory Phase 6: Automatic Regression Reports
 *
 * Generates comprehensive French regression reports that can be:
 * - Displayed in the Innovation Center
 * - Exported as JSON
 * - Used as evidence in scientific publications
 */

import { createHash } from "node:crypto";
import type { V3BenchmarkResult } from "./corpusSchema";
import type { RegressionReport } from "./observatoryStore";
import type { DashboardSnapshot } from "./scientificDashboard";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface AutoRegressionReport {
  id: string;
  generatedAt: string;
  version: string;
  previousVersion: string;
  status: "pass" | "fail" | "warning";
  executiveSummary: string;
  sections: Array<{
    title: string;
    content: string;
    data?: Record<string, unknown>;
  }>;
  metadata: {
    totalSamples: number;
    duration: number; // ms
    f1Delta: number;
    regressionCount: number;
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatPercent(value: number): string {
  return `${(value * 100).toFixed(2)}%`;
}

function formatDelta(current: number, previous: number): string {
  const delta = current - previous;
  const sign = delta >= 0 ? "+" : "";
  return `${sign}${(delta * 100).toFixed(2)}pp`;
}

// ---------------------------------------------------------------------------
// Core
// ---------------------------------------------------------------------------

/**
 * Génère un rapport de régression automatique complet en français.
 *
 * @param currentBenchmark  Résultat du benchmark actuel
 * @param previousBenchmark Résultat du benchmark précédent (ou null)
 * @param regressionReport  Rapport de régression du store
 * @param dashboardSnapshot Instantané du tableau de bord
 * @param version           Version actuelle
 */
export function generateAutoRegressionReport(
  currentBenchmark: V3BenchmarkResult,
  previousBenchmark: V3BenchmarkResult | null,
  regressionReport: RegressionReport,
  dashboardSnapshot: DashboardSnapshot,
  version: string,
): AutoRegressionReport {
  const startTime = Date.now();
  const generatedAt = new Date().toISOString();
  const previousVersion = previousBenchmark?.version ?? "inconnue";

  // Déterminer le statut global
  let status: "pass" | "fail" | "warning" = "pass";
  if (regressionReport.regressions.length > 0) {
    const hasCritical = regressionReport.regressions.some((r) => r.severity === "critical");
    status = hasCritical ? "fail" : "warning";
  }

  // Calculer le delta F1
  const f1Delta = previousBenchmark
    ? currentBenchmark.metrics.f1Score - previousBenchmark.metrics.f1Score
    : 0;

  // Calculer la durée approximative (temps de génération du rapport)
  const duration = Date.now() - startTime;

  // Générer l'ID du rapport
  const id = createHash("sha256")
    .update(`${version}-${generatedAt}`, "utf-8")
    .digest("hex")
    .slice(0, 16);

  // 1. Résumé exécutif
  const executiveSummary = buildExecutiveSummary(status, f1Delta, regressionReport.regressions.length);

  // 2. Sections
  const sections: AutoRegressionReport["sections"] = [];

  // Section : Métriques globales
  sections.push(buildGlobalMetricsSection(currentBenchmark, previousBenchmark));

  // Section : Analyse par source LLM
  sections.push(buildByLLMSection(dashboardSnapshot));

  // Section : Régressions détectées
  sections.push(buildRegressionsSection(regressionReport));

  // Section : Évolution temporelle
  sections.push(buildTimelineSection(dashboardSnapshot));

  // Section : Recommandations
  sections.push(buildRecommendationsSection(regressionReport, status));

  return {
    id,
    generatedAt,
    version,
    previousVersion,
    status,
    executiveSummary,
    sections,
    metadata: {
      totalSamples: 0, // pas disponible directement dans V3BenchmarkResult
      duration,
      f1Delta: Math.round(f1Delta * 10000) / 10000,
      regressionCount: regressionReport.regressions.length,
    },
  };
}

// ---------------------------------------------------------------------------
// Section builders
// ---------------------------------------------------------------------------

function buildExecutiveSummary(
  status: "pass" | "fail" | "warning",
  f1Delta: number,
  regressionCount: number,
): string {
  if (status === "pass") {
    return "Le benchmark est passé sans régression détectée. Toutes les métriques sont stables ou en amélioration par rapport à la version précédente.";
  }

  if (status === "warning") {
    const dir = f1Delta >= 0 ? "en légère amélioration" : "en légère baisse";
    return `Le benchmark présente ${regressionCount} régression(s) mineure(s). Le score F1 est ${dir} par rapport à la version précédente. Une investigation est recommandée.`;
  }

  return `ALERT : ${regressionCount} régression(s) critique(s) détectée(s). Le score F1 a baissé de ${Math.abs(f1Delta * 100).toFixed(2)} points de pourcentage. Un correctif est requis avant tout déploiement.`;
}

function buildGlobalMetricsSection(
  current: V3BenchmarkResult,
  previous: V3BenchmarkResult | null,
): { title: string; content: string; data?: Record<string, unknown> } {
  const m = current.metrics;
  const lines: string[] = [];

  lines.push("F1 Score      : " + formatPercent(m.f1Score));
  lines.push("Précision     : " + formatPercent(m.precision));
  lines.push("Rappel        : " + formatPercent(m.recall));
  lines.push("Accuracy      : " + formatPercent(m.accuracy));
  lines.push("Faux positifs : " + formatPercent(m.falsePositiveRate));
  lines.push("Faux négatifs : " + formatPercent(m.falseNegativeRate));
  lines.push("Indéterminé   : " + formatPercent(m.indeterminateRate));

  if (previous) {
    lines.push("");
    lines.push("Variations par rapport à la version précédente :");
    lines.push("F1 Score      : " + formatDelta(m.f1Score, previous.metrics.f1Score));
    lines.push("Précision     : " + formatDelta(m.precision, previous.metrics.precision));
    lines.push("Rappel        : " + formatDelta(m.recall, previous.metrics.recall));
    lines.push("Accuracy      : " + formatDelta(m.accuracy, previous.metrics.accuracy));
  }

  return {
    title: "Métriques globales",
    content: lines.join("\n"),
    data: {
      f1Score: m.f1Score,
      precision: m.precision,
      recall: m.recall,
      accuracy: m.accuracy,
      ...(previous ? {
        previousF1Score: previous.metrics.f1Score,
        previousPrecision: previous.metrics.precision,
        previousRecall: previous.metrics.recall,
      } : {}),
    },
  };
}

function buildByLLMSection(snapshot: DashboardSnapshot): { title: string; content: string; data?: Record<string, unknown> } {
  const llmEntries = Object.entries(snapshot.byLLM);

  if (llmEntries.length === 0) {
    return {
      title: "Analyse par source LLM",
      content: "Aucune donnée par source LLM disponible. Les résultats agrégés par LLM seront disponibles lorsque des benchmarks spécifiques par modèle seront exécutés.",
    };
  }

  const lines: string[] = [];
  for (const [llm, m] of llmEntries) {
    lines.push(`${llm} : F1=${formatPercent(m.f1)} P=${formatPercent(m.precision)} R=${formatPercent(m.recall)} (n=${m.samples})`);
  }

  return {
    title: "Analyse par source LLM",
    content: lines.join("\n"),
    data: { byLLM: snapshot.byLLM },
  };
}

function buildRegressionsSection(report: RegressionReport): { title: string; content: string; data?: Record<string, unknown> } {
  if (report.regressions.length === 0) {
    return {
      title: "Regressions détectées",
      content: "Aucune régression détectée. Toutes les métriques surveillées sont dans les seuils acceptables.",
    };
  }

  const lines: string[] = [];
  lines.push(`${report.regressions.length} régression(s) détectée(s) :`);
  lines.push("");

  for (const r of report.regressions) {
    const severity = r.severity === "critical" ? "CRITIQUE" : "AVERTISSEMENT";
    lines.push(`• ${r.metric} [${severity}]`);
    lines.push(`  Référence : ${formatPercent(r.baseline)} → Actuel : ${formatPercent(r.current)}`);
    lines.push(`  Variation : -${r.delta}%`);
    lines.push("");
  }

  return {
    title: "Regressions détectées",
    content: lines.join("\n"),
    data: {
      regressions: report.regressions,
      status: report.status,
    },
  };
}

function buildTimelineSection(snapshot: DashboardSnapshot): { title: string; content: string; data?: Record<string, unknown> } {
  if (snapshot.metricsTimeline.length === 0) {
    return {
      title: "Évolution temporelle",
      content: "Aucune donnée temporelle disponible.",
    };
  }

  const lines: string[] = [];
  lines.push("Évolution du score F1 :");
  lines.push("");

  for (const entry of snapshot.metricsTimeline) {
    lines.push(`  ${entry.version} (${entry.timestamp.split("T")[0]}) : ${formatPercent(entry.f1)}`);
  }

  // Tendance
  if (snapshot.metricsTimeline.length >= 2) {
    const first = snapshot.metricsTimeline[0].f1;
    const last = snapshot.metricsTimeline[snapshot.metricsTimeline.length - 1].f1;
    const diff = last - first;
    const direction = diff > 0.005 ? "hausse" : diff < -0.005 ? "baisse" : "stable";
    lines.push("");
    lines.push(`Tendance globale : ${direction} (${diff >= 0 ? "+" : ""}${(diff * 100).toFixed(2)}pp)`);
  }

  return {
    title: "Évolution temporelle",
    content: lines.join("\n"),
    data: { timeline: snapshot.metricsTimeline },
  };
}

function buildRecommendationsSection(
  report: RegressionReport,
  status: "pass" | "fail" | "warning",
): { title: string; content: string; data?: Record<string, unknown> } {
  const recs: string[] = [];

  if (status === "pass") {
    recs.push("• Aucune action corrective nécessaire.");
    recs.push("• Poursuivre la surveillance continue des métriques.");
  } else {
    // Recommandations basées sur les métriques régressées
    const regressedMetrics = report.regressions.map((r) => r.metric);

    if (regressedMetrics.includes("precision")) {
      recs.push("• Enquêter sur l'augmentation des faux positifs. Vérifier les textes humains proches de la frontière.");
    }
    if (regressedMetrics.includes("recall")) {
      recs.push("• Analyser les textes IA non détectés. Vérifier si de nouveaux patterns doivent être ajoutés.");
    }
    if (regressedMetrics.includes("f1Score")) {
      recs.push("• Le F1 étant impacté, revoir l'équilibre global précision/rappel.");
    }
    if (regressedMetrics.includes("accuracy")) {
      recs.push("• Examiner les erreurs de classification réparties par domaine et longueur.");
    }

    if (status === "fail") {
      recs.push("• ATTENTION : Déploiement bloqué. Résoudre les régressions critiques avant de continuer.");
    } else {
      recs.push("• Surveillance renforcée recommandée pour les prochains commits.");
    }
  }

  return {
    title: "Recommandations",
    content: recs.join("\n"),
  };
}