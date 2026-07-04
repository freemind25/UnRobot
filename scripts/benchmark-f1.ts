/**
 * Benchmark F1-IA — Mesure la précision de détection sur tous les datasets.
 *
 * Parcourt tous les fichiers JSON dans public/datasets/,
 * exécute analyzeText sur chaque texte, et calcule :
 * - Précision, Rappel, F1 pour la classe "IA"
 * - Matrice de confusion
 * - Taux de faux positifs / faux négatifs
 *
 * Philosophie 4 statuts : les textes classés "indeterminate" ou "insufficient"
 * sont EXCLUS du calcul F1. On ne mesure la performance que sur les textes
 * où le système produit un verdict clair (IA probable ou Humain).
 *
 * Usage: npx tsx scripts/benchmark-f1.ts
 */

import { analyzeText } from "../src/lib/textAnalysis";
import { readFileSync, readdirSync } from "fs";
import { join } from "path";

interface Sample {
  text: string;
  label: string;
  addedAt?: string;
}

interface ConfusionMatrix {
  tp: number; // IA détecté comme IA
  tn: number; // Humain détecté comme humain
  fp: number; // Humain détecté comme IA (faux positif)
  fn: number; // IA détecté comme humain (faux négatif)
}

function isClassifiedAsAI(result: ReturnType<typeof analyzeText>): boolean {
  return result.classification === "ai";
}

function isExcludedFromF1(result: ReturnType<typeof analyzeText>): boolean {
  return result.classification === "indeterminate" || result.classification === "insufficient";
}

function loadDatasets(dir: string, minLen = 300): { samples: Sample[]; filesLoaded: number; filtered: number; duplicates: number } {
  const files = readdirSync(dir).filter(f => f.endsWith(".json")).sort();
  const seen = new Set<string>();
  const samples: Sample[] = [];
  let totalRaw = 0;
  let dupes = 0;

  for (const file of files) {
    const raw = JSON.parse(readFileSync(join(dir, file), "utf-8"));
    const items: Sample[] = Array.isArray(raw) ? raw : [raw];
    for (const s of items) {
      totalRaw++;
      if (!s.text || !s.label || s.text.length < minLen) continue;
      const key = s.text.slice(0, 100) + "|" + s.label;
      if (seen.has(key)) { dupes++; continue; }
      seen.add(key);
      samples.push(s);
    }
  }

  return { samples, filesLoaded: files.length, filtered: totalRaw - samples.length - dupes, duplicates: dupes };
}

function runBenchmark() {
  console.log("═".repeat(72));
  console.log("  UNROBOT V2 — BENCHMARK F1-IA (4 statuts)");
  console.log("  indeterminate/insufficient exclus du calcul F1");
  console.log("═".repeat(72));

  // Charger les datasets (filtrer les textes < 300 car. — trop courts pour l'analyse linguistique)
  const MIN_TEXT_LENGTH = 150;
  const { samples, filesLoaded, filtered, duplicates } = loadDatasets("public/datasets", MIN_TEXT_LENGTH);
  const aiSamples = samples.filter(s => s.label.toLowerCase() === "ai");
  const humanSamples = samples.filter(s => s.label.toLowerCase() === "human");

  console.log(`\n  Datasets chargés : ${filesLoaded} fichiers`);
  console.log(`  Textes filtrés (< ${MIN_TEXT_LENGTH} car.) : ${filtered}`);
  console.log(`  Doublons retirés : ${duplicates}`);
  console.log(`  Échantillons uniques retenus : ${samples.length}`);
  console.log(`    IA : ${aiSamples.length}`);
  console.log(`    Humain : ${humanSamples.length}`);

  if (samples.length === 0) {
    console.log("\n  ⚠️ Aucun échantillon trouvé. Abandon.");
    return;
  }

  // Matrice de confusion
  const matrix: ConfusionMatrix = { tp: 0, tn: 0, fp: 0, fn: 0 };

  // Résultats détaillés pour les erreurs
  const errors: { text: string; expected: string; predicted: string; score: number }[] = [];

  // Compteurs pour les exclusions
  let excludedIndeterminate = 0;
  let excludedInsufficient = 0;
  const excludedDetails: { label: string; classification: string; score: number }[] = [];

  // Analyser chaque échantillon
  const allSamples = [...aiSamples.map(s => ({ ...s, expectedIsAI: true })),
                       ...humanSamples.map(s => ({ ...s, expectedIsAI: false }))];

  console.log(`\n  Analyse en cours...`);

  for (const sample of allSamples) {
    const result = analyzeText(sample.text);

    // Exclure les textes indéterminés/insuffisants du F1
    if (isExcludedFromF1(result)) {
      if (result.classification === "indeterminate") excludedIndeterminate++;
      else excludedInsufficient++;
      excludedDetails.push({
        label: sample.expectedIsAI ? "ai" : "human",
        classification: result.classification,
        score: result.score,
      });
      continue;
    }

    const predictedAI = isClassifiedAsAI(result);

    if (sample.expectedIsAI && predictedAI) matrix.tp++;
    else if (!sample.expectedIsAI && !predictedAI) matrix.tn++;
    else if (!sample.expectedIsAI && predictedAI) {
      matrix.fp++;
      errors.push({
        text: sample.text.slice(0, 80),
        expected: "human",
        predicted: result.classification,
        score: result.score,
      });
    } else {
      matrix.fn++;
      errors.push({
        text: sample.text.slice(0, 80),
        expected: "ai",
        predicted: result.classification,
        score: result.score,
      });
    }
  }

  const evaluated = matrix.tp + matrix.tn + matrix.fp + matrix.fn;

  // Calculs
  const accuracy = evaluated > 0 ? ((matrix.tp + matrix.tn) / evaluated) * 100 : 0;

  const precision = matrix.tp + matrix.fp > 0
    ? (matrix.tp / (matrix.tp + matrix.fp)) * 100 : 0;
  const recall = matrix.tp + matrix.fn > 0
    ? (matrix.tp / (matrix.tp + matrix.fn)) * 100 : 0;
  const f1 = precision + recall > 0
    ? (2 * precision * recall) / (precision + recall) : 0;

  const specificity = matrix.tn + matrix.fp > 0
    ? (matrix.tn / (matrix.tn + matrix.fp)) * 100 : 0;
  const fpr = matrix.tn + matrix.fp > 0 ? ((matrix.fp / (matrix.tn + matrix.fp)) * 100) : 0; // False Positive Rate

  // Affichage
  console.log(`\n${"═".repeat(72)}`);
  console.log("  EXCLUSIONS DU CALCUL F1");
  console.log(`${"═".repeat(72)}`);
  console.log(`  Indéterminés (exclus)  : ${excludedIndeterminate}`);
  console.log(`  Insuffisants (exclus)  : ${excludedInsufficient}`);
  console.log(`  Total exclu            : ${excludedIndeterminate + excludedInsufficient}`);
  console.log(`  Textes évalués (F1)    : ${evaluated} / ${samples.length}`);

  // Détail des exclusions
  const exAI = excludedDetails.filter(e => e.label === "ai").length;
  const exHuman = excludedDetails.filter(e => e.label === "human").length;
  console.log(`    dont IA réels        : ${exAI}`);
  console.log(`    dont Humains réels   : ${exHuman}`);

  console.log(`\n${"═".repeat(72)}`);
  console.log(`  MATRICE DE CONFUSION (sur ${evaluated} textes évalués)`);
  console.log(`${"═".repeat(72)}`);
  console.log(`                      Prédit IA    Prédit Humain`);
  console.log(`  Réel IA             ${String(matrix.tp).padStart(6)}        ${String(matrix.fn).padStart(8)}`);
  console.log(`  Réel Humain         ${String(matrix.fp).padStart(6)}        ${String(matrix.tn).padStart(8)}`);

  console.log(`\n${"═".repeat(72)}`);
  console.log(`  MÉTRIQUES F1-IA (4 statuts, exclusions retirées)`);
  console.log(`${"═".repeat(72)}`);
  console.log(`  Accuracy (exactitude)  : ${accuracy.toFixed(1)}%`);
  console.log(`  Précision (IA)         : ${precision.toFixed(1)}%`);
  console.log(`  Rappel (IA)            : ${recall.toFixed(1)}%`);
  console.log(`  F1-Score (IA)          : ${f1.toFixed(1)}%`);
  console.log(`  Spécificité (Humain)   : ${specificity.toFixed(1)}%`);
  console.log(`  Taux de faux positifs  : ${fpr.toFixed(1)}%`);

  // Score moyen par classe (sur TOUS les textes)
  const aiScores: number[] = [];
  const humanScores: number[] = [];
  for (const s of aiSamples) aiScores.push(analyzeText(s.text).score);
  for (const s of humanSamples) humanScores.push(analyzeText(s.text).score);
  if (aiScores.length > 0) {
    const avgAI = aiScores.reduce((a, b) => a + b, 0) / aiScores.length;
    console.log(`\n  Score moyen IA     : ${avgAI.toFixed(1)}`);
  }
  if (humanScores.length > 0) {
    const avgHuman = humanScores.reduce((a, b) => a + b, 0) / humanScores.length;
    console.log(`  Score moyen Humain  : ${avgHuman.toFixed(1)}`);
    if (aiScores.length > 0) {
      const avgAI = aiScores.reduce((a, b) => a + b, 0) / aiScores.length;
      console.log(`  Gap moyen IA-H    : ${(avgAI - avgHuman).toFixed(1)}`);
    }
  }

  // Top erreurs (faux négatifs — IA non détectée)
  const fnErrors = errors.filter(e => e.expected === "ai");
  if (fnErrors.length > 0) {
    console.log(`\n${"═".repeat(72)}`);
    console.log(`  TOP FAUX NÉGATIFS (IA classée humain) — ${fnErrors.length} erreurs`);
    console.log(`${"═".repeat(72)}`);
    for (const e of fnErrors.slice(0, 5)) {
      console.log(`  [score=${e.score.toFixed(0)}] "${e.text}..."`);
    }
  }

  // Top faux positifs
  const fpErrors = errors.filter(e => e.expected === "human");
  if (fpErrors.length > 0) {
    console.log(`\n${"═".repeat(72)}`);
    console.log(`  TOP FAUX POSITIFS (Humain classé IA) — ${fpErrors.length} erreurs`);
    console.log(`${"═".repeat(72)}`);
    for (const e of fpErrors.slice(0, 5)) {
      console.log(`  [score=${e.score.toFixed(0)}] "${e.text}..."`);
    }
  }

  // Verdict
  console.log(`\n${"═".repeat(72)}`);
  if (f1 >= 90) {
    console.log(`  🎉 F1-IA = ${f1.toFixed(1)}% — Objectif 90%+ ATTEINT (sur ${evaluated} textes évalués)`);
  } else if (f1 >= 75) {
    console.log(`  ⚠️  F1-IA = ${f1.toFixed(1)}% — Au-dessus de 75% mais en dessous de 90%`);
  } else {
    console.log(`  ❌ F1-IA = ${f1.toFixed(1)}% — En dessous de 75%, ajustements nécessaires`);
  }
  console.log(`${"═".repeat(72)}`);

  // Process exit code for CI
  if (f1 < 50) process.exit(1);
}

runBenchmark();