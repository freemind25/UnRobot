/**
 * QAF-3.5 — Script de génération du rapport SVP.
 *
 * Usage :
 *   npx tsx src/lib/__tests__/svp/generateReport.ts
 *
 * Génère :
 *   1. Rapport console avec résumé et métriques
 *   2. Rapport JSON complet dans /download/unrobot-svp-report.json
 */

import { analyzeText } from "../../textAnalysis";
import { CORPUS_N2, CORPUS_N2_HUMAN, CORPUS_N2_AI } from "./corpusN2";
import { generateCorpusN3 } from "./corpusN3";
import { computeQualityScore, type QualityScoreReport } from "./qualityScore";

/* ── Helpers ──────────────────────────────────────────────────── */

function mean(arr: number[]): number {
  if (arr.length === 0) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function bar(score: number, width = 30): string {
  const filled = Math.round((score / 100) * width);
  return "█".repeat(filled) + "░".repeat(width - filled);
}

function section(title: string): void {
  console.log(`\n${"═".repeat(60)}`);
  console.log(`  ${title}`);
  console.log(`${"═".repeat(60)}`);
}

/* ── Main ─────────────────────────────────────────────────────── */

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║     UNROBOT — Scientific Validation Protocol (SVP)          ║");
  console.log("║     Rapport de validation automatisé                        ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log(`  Date     : ${new Date().toISOString()}`);
  console.log(`  Corpus N2: ${CORPUS_N2.length} textes (${CORPUS_N2_HUMAN.length} humains, ${CORPUS_N2_AI.length} IA)`);

  // ── 1. Analyse complète du corpus N2 ──
  section("1. Analyse du Corpus N2 (100 textes)");

  const n2Results = CORPUS_N2.map(entry => {
    const result = analyzeText(entry.text);
    return { ...entry, result };
  });

  const aiScores = n2Results.filter(r => r.type === "ai").map(r => r.result.score);
  const humanScores = n2Results.filter(r => r.type === "human").map(r => r.result.score);

  console.log(`\n  Textes IA :`);
  console.log(`    Score moyen   : ${mean(aiScores).toFixed(1)}`);
  console.log(`    Score médian  : ${aiScores.sort((a, b) => a - b)[Math.floor(aiScores.length / 2)]}`);
  console.log(`    Min / Max     : ${Math.min(...aiScores)} / ${Math.max(...aiScores)}`);
  console.log(`    > 50          : ${aiScores.filter(s => s > 50).length}/${aiScores.length} (${(aiScores.filter(s => s > 50).length / aiScores.length * 100).toFixed(0)}%)`);

  console.log(`\n  Textes humains :`);
  console.log(`    Score moyen   : ${mean(humanScores).toFixed(1)}`);
  console.log(`    Score médian  : ${humanScores.sort((a, b) => a - b)[Math.floor(humanScores.length / 2)]}`);
  console.log(`    Min / Max     : ${Math.min(...humanScores)} / ${Math.max(...humanScores)}`);
  console.log(`    < 50          : ${humanScores.filter(s => s < 50).length}/${humanScores.length} (${(humanScores.filter(s => s < 50).length / humanScores.length * 100).toFixed(0)}%)`);

  const gap = mean(aiScores) - mean(humanScores);
  console.log(`\n  GAP IA - Humain : ${gap.toFixed(1)} points`);

  // ── 2. Métriques par signal ──
  section("2. Signaux individuels (IA moyen vs Humain moyen)");

  const metricKeys = [
    { key: "burstinessScore", label: "Burstiness" },
    { key: "vocabularyScore", label: "Vocabulaire" },
    { key: "transitionScore", label: "Transitions" },
    { key: "perfectionScore", label: "Perfection" },
    { key: "voiceScore", label: "Voix" },
    { key: "perplexityScore", label: "Perplexité" },
    { key: "entropyScore", label: "Entropie" },
    { key: "depthScore", label: "Profondeur" },
    { key: "structureScore", label: "Structure" },
    { key: "passiveVoiceScore", label: "Voix passive" },
    { key: "humanizationScore", label: "Humanisation" },
  ] as const;

  for (const { key, label } of metricKeys) {
    const aiM = mean(n2Results.filter(r => r.type === "ai").map(r => r.result[key] as number));
    const huM = mean(n2Results.filter(r => r.type === "human").map(r => r.result[key] as number));
    const direction = aiM >= huM ? "✓" : "↻";
    console.log(`  ${label.padEnd(16)} IA: ${String(aiM.toFixed(1)).padStart(5)}  HU: ${String(huM.toFixed(1)).padStart(5)}  Δ: ${(aiM - huM).toFixed(1).padStart(6)}  ${direction}`);
  }

  // ── 3. Quality Score Composite ──
  section("3. Quality Score Composite (QSC)");

  const report: QualityScoreReport = computeQualityScore({
    corpus: CORPUS_N2.map(e => ({
      id: e.id, label: e.label, type: e.type, text: e.text, lang: e.lang,
    })),
    analyzeFn: analyzeText,
  });

  console.log(`\n  SCORE COMPOSITE : ${report.qualityScore}/100 ${bar(report.qualityScore)}`);
  console.log(`\n  Composantes :`);
  console.log(`    Accuracy    : ${String(report.accuracy).padStart(6)}%  ${bar(report.accuracy)}`);
  console.log(`    Séparation  : ${String(report.separation.score).padStart(6)}/100  ${bar(report.separation.score)}  (gap=${report.separation.gap})`);
  console.log(`    Consistance : ${String(report.consistency.score).padStart(6)}/100  ${bar(report.consistency.score)}  (σ=${report.consistency.scoreStdDev})`);
  console.log(`    Calibration : ${String(report.calibration.score).padStart(6)}/100  ${bar(report.calibration.score)}  (F1-IA=${report.calibration.aiF1}, F1-HU=${report.calibration.humanF1})`);
  console.log(`    Robustesse  : ${String(report.robustness.score).padStart(6)}/100  ${bar(report.robustness.score)}`);

  console.log(`\n  Poids :`);
  for (const [k, v] of Object.entries(report.weights)) {
    console.log(`    ${k.padEnd(14)} : ${(v * 100).toFixed(0)}%`);
  }

  // ── 4. Calibration détaillée ──
  section("4. Calibration détaillée");

  console.log(`\n  IA détectée :`);
  console.log(`    Precision : ${report.calibration.aiPrecision}%`);
  console.log(`    Recall    : ${report.calibration.aiRecall}%`);
  console.log(`    F1-Score  : ${report.calibration.aiF1}%`);
  console.log(`\n  Humain détecté :`);
  console.log(`    Precision : ${report.calibration.humanPrecision}%`);
  console.log(`    Recall    : ${report.calibration.humanRecall}%`);
  console.log(`    F1-Score  : ${report.calibration.humanF1}%`);

  // ── 5. Erreurs de classification ──
  section("5. Erreurs de classification (faux positifs/négatifs)");

  const falsePositives = report.classifications.filter(
    c => c.expectedType === "human" && c.actualClassification === "ai"
  );
  const falseNegatives = report.classifications.filter(
    c => c.expectedType === "ai" && c.actualClassification === "human"
  );

  console.log(`\n  Faux positifs (humain classé IA) : ${falsePositives.length}`);
  for (const fp of falsePositives) {
    console.log(`    ${fp.id.padEnd(20)} score=${String(fp.actualScore).padStart(4)}  ${fp.label}`);
  }

  console.log(`\n  Faux négatifs (IA classée humain) : ${falseNegatives.length}`);
  for (const fn of falseNegatives) {
    console.log(`    ${fn.id.padEnd(20)} score=${String(fn.actualScore).padStart(4)}  ${fn.label}`);
  }

  // ── 6. Validation N3 ──
  section("6. Validation Corpus N3 (échantillon 100 textes)");

  const n3Sample = generateCorpusN3({ total: 100, seed: 42 });
  const n3AI = n3Sample.filter(e => e.type === "ai").map(e => analyzeText(e.text).score);
  const n3HU = n3Sample.filter(e => e.type === "human").map(e => analyzeText(e.text).score);

  console.log(`\n  N3 — 100 textes générés (50 IA / 50 humain) :`);
  console.log(`    IA moyen   : ${mean(n3AI).toFixed(1)}`);
  console.log(`    Humain moy. : ${mean(n3HU).toFixed(1)}`);
  console.log(`    GAP        : ${(mean(n3AI) - mean(n3HU)).toFixed(1)} points`);

  // ── 7. Résumé final ──
  section("RÉSUMÉ FINAL");

  const grade =
    report.qualityScore >= 80 ? "A — Excellent" :
    report.qualityScore >= 70 ? "B — Bon" :
    report.qualityScore >= 60 ? "C — Acceptable" :
    report.qualityScore >= 50 ? "D — À améliorer" :
    "E — Insuffisant";

  console.log(`\n  Quality Score Composite : ${report.qualityScore}/100`);
  console.log(`  Grade                   : ${grade}`);
  console.log(`  Textes évalués          : ${report.totalEvaluated}`);
  console.log(`  Accuracy                : ${report.accuracy}%`);
  console.log(`  F1-IA / F1-Humain       : ${report.calibration.aiF1}% / ${report.calibration.humanF1}%`);

  // Sauvegarder le rapport JSON
  const fs = await import("fs");
  const path = await import("path");
  const outputPath = path.resolve("/home/z/my-project/download/unrobot-svp-report.json");

  // Nettoyer les champs pour le JSON (enlever les résultats individuels lourds)
  const jsonReport = {
    ...report,
    classifications: report.classifications.map(c => ({
      id: c.id,
      label: c.label,
      expectedType: c.expectedType,
      actualScore: c.actualScore,
      actualClassification: c.actualClassification,
      correct: c.correct,
      confidence: c.confidence,
    })),
    n3SampleResults: {
      aiMeanScore: Math.round(mean(n3AI) * 10) / 10,
      humanMeanScore: Math.round(mean(n3HU) * 10) / 10,
      gap: Math.round((mean(n3AI) - mean(n3HU)) * 10) / 10,
    },
  };

  fs.writeFileSync(outputPath, JSON.stringify(jsonReport, null, 2));
  console.log(`\n  Rapport JSON sauvegardé : ${outputPath}`);
}

main().catch((err) => {
  console.error("Erreur lors de la génération du rapport SVP:", err);
  process.exit(1);
});