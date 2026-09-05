/**
 * Observatory Phase 3: Continuous Benchmark
 *
 * Provides a runContinuousBenchmark() function that can be called from CI
 * or from the Innovation Center. It:
 * 1. Loads a corpus manifest and samples
 * 2. Runs the benchmark engine
 * 3. Compares with previous results (from benchmark-history.json)
 * 4. Detects regressions
 * 5. Returns a complete ContinuousBenchmarkReport
 */

import type { V3CorpusManifest, V3BenchmarkResult } from "./corpusSchema";
import { CorpusType } from "./corpusSchema";
import { runBenchmark as runV3Benchmark } from "./benchmarkEngine";
import { detectRegressions, type RegressionReport } from "./observatoryStore";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ContinuousBenchmarkConfig {
  corpusManifest: V3CorpusManifest;
  samples: Array<{ text: string; expectedLabel: "human" | "ai"; domain?: string; wordCount?: number }>;
  previousResults?: V3BenchmarkResult[]; // from benchmark-history.json
  maxF1DropThreshold?: number; // default 2.0
  version: string;
}

export type Trend = "improving" | "stable" | "degrading" | "unknown";

export interface ContinuousBenchmarkReport {
  version: string;
  timestamp: string;
  benchmarkResult: V3BenchmarkResult;
  regressionReport: RegressionReport;
  trend: Trend;
  recommendations: string[];
}

// ---------------------------------------------------------------------------
// Core
// ---------------------------------------------------------------------------

/**
 * Détermine la tendance du F1 sur les derniers résultats.
 * Compare les 3 derniers résultats si disponibles, sinon moins.
 */
function determineTrend(history: V3BenchmarkResult[]): Trend {
  if (history.length < 2) return "unknown";

  // Prendre les 3 derniers (ou moins)
  const recent = history.slice(-3);
  const f1Values = recent.map((r) => r.metrics.f1Score);

  if (f1Values.length < 2) return "unknown";

  // Calculer la pente moyenne
  let totalDelta = 0;
  for (let i = 1; i < f1Values.length; i++) {
    totalDelta += f1Values[i] - f1Values[i - 1];
  }
  const avgDelta = totalDelta / (f1Values.length - 1);

  // Seuils : 0.005 = stabilité, au-delà = amélioration/dégradation
  if (avgDelta > 0.005) return "improving";
  if (avgDelta < -0.005) return "degrading";
  return "stable";
}

/**
 * Génère des recommandations en français basées sur les régressions détectées.
 */
function generateRecommendations(report: RegressionReport): string[] {
  const recs: string[] = [];

  if (report.regressions.length === 0) {
    recs.push("Aucune action requise. Les métriques sont stables ou en amélioration.");
    return recs;
  }

  // Identifier la régression la plus sévère
  const sorted = [...report.regressions].sort((a, b) => b.delta - a.delta);
  const worst = sorted[0];

  switch (worst.metric) {
    case "f1Score":
      recs.push("Le score F1 global a régressé. Vérifier l'équilibre entre précision et rappel.");
      recs.push("Examiner les nouveaux faux positifs et faux négatifs dans le corpus de référence.");
      break;
    case "precision":
      recs.push("La précision a diminué — plus de textes humains sont faussement classés comme IA.");
      recs.push("Envisager de resserrer les seuils de détection pour les textes à la frontière.");
      break;
    case "recall":
      recs.push("Le rappel a diminué — plus de textes IA échappent à la détection.");
      recs.push("Vérifier si de nouveaux patterns IA ne sont pas couverts par le moteur de détection.");
      break;
    case "accuracy":
      recs.push("L'accuracy globale a régressé. Examiner les erreurs de classification par domaine.");
      break;
  }

  if (worst.severity === "critical") {
    recs.push("ATTENTION : Régression critique détectée. Bloquer le déploiement jusqu'à résolution.");
  }

  // Recommandations supplémentaires basées sur le nombre de régressions
  if (report.regressions.length > 1) {
    recs.push("Plusieurs métriques sont en régression. Effectuer une analyse complète du corpus.");
  }

  return recs;
}

/**
 * Exécute un benchmark continu complet.
 *
 * 1. Lance le benchmark avec le moteur V3
 * 2. Compare avec les résultats précédents
 * 3. Détecte les régressions
 * 4. Détermine la tendance
 * 5. Génère des recommandations
 */
export function runContinuousBenchmark(config: ContinuousBenchmarkConfig): ContinuousBenchmarkReport {
  const { corpusManifest, samples, previousResults, maxF1DropThreshold, version } = config;

  // 1. Exécuter le benchmark
  const benchmarkResult = runV3Benchmark({
    corpusManifest,
    samples: samples.map((s) => ({ text: s.text, expectedLabel: s.expectedLabel })),
    version,
  });

  // 2. Construire l'historique complet (précédent + nouveau)
  const fullHistory = previousResults
    ? [...previousResults, benchmarkResult]
    : [benchmarkResult];

  // 3. Détecter les régressions
  const regressionReport = detectRegressions(
    fullHistory,
    maxF1DropThreshold ?? 2.0,
  );

  // 4. Déterminer la tendance
  const trend = determineTrend(fullHistory);

  // 5. Générer les recommandations
  const recommendations = generateRecommendations(regressionReport);

  return {
    version,
    timestamp: new Date().toISOString(),
    benchmarkResult,
    regressionReport,
    trend,
    recommendations,
  };
}

/**
 * Validation rapide (spot check) avec un petit ensemble de textes.
 * Retourne directement le résultat du benchmark sans rapport de régression.
 */
export function runQuickValidation(
  texts: Array<{ text: string; expected: "human" | "ai" }>,
  version: string,
): V3BenchmarkResult {
  // Créer un manifeste minimal pour le benchmark
  const manifest: V3CorpusManifest = {
    id: "quick-validation",
    name: "Validation Rapide",
    version: "1.0.0",
    type: CorpusType.AI_GENERATED,
    source: "human",
    language: "fr",
    createdAt: new Date().toISOString(),
    checksum: "0".repeat(64),
    stats: {
      totalSamples: texts.length,
      avgWordCount: 0,
      minWordCount: 0,
      maxWordCount: 0,
      avgSentenceCount: 0,
      domainDistribution: {},
      lengthDistribution: { short: 0, medium: 0, long: 0 },
    },
  };

  return runV3Benchmark({
    corpusManifest: manifest,
    samples: texts.map(t => ({ text: t.text, expectedLabel: t.expected })),
    version,
  });
}