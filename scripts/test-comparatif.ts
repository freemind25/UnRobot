/**
 * Test comparatif : Texte Humain vs Texte IA
 * Utilise le pipeline d'analyse complet d'UnRobot V2.
 */

import { analyzeText } from "../src/lib/textAnalysis";
import { readFileSync } from "fs";
import { join } from "path";

const HUMAN_PATH = join(import.meta.dirname, "..", "upload", "Humain.txt");
const IA_PATH = join(import.meta.dirname, "..", "upload", "IA.txt");

function runAnalysis(label: string, filePath: string) {
  const text = readFileSync(filePath, "utf-8");
  console.log(`\n${"═".repeat(76)}`);
  console.log(`  ANALYSE : ${label}`);
  console.log(`${"═".repeat(76)}`);
  console.log(`  Fichier      : ${filePath.split("/").pop()}`);
  console.log(`  Taille       : ${text.length.toLocaleString("fr-FR")} caractères, ~${text.split(/\s+/).length.toLocaleString("fr-FR")} mots`);
  console.log(`  Phrases      : ${text.split(/[.!?]+/).filter(s => s.trim()).length}`);

  const result = analyzeText(text);

  // Score principal
  console.log(`\n  ┌─────────────────────────────────────────────────────────────────────┐`);
  console.log(`  │  SCORE IA DÉTECTÉ : ${String(result.score.toFixed(1)).padStart(5)} / 100                              │`);
  const bar = "█".repeat(Math.round(result.score / 2)) + "░".repeat(50 - Math.round(result.score / 2));
  console.log(`  │  [${bar}]  │`);
  console.log(`  │  Classification : ${result.classificationLabel.padEnd(42)} │`);
  console.log(`  └─────────────────────────────────────────────────────────────────────┘`);

  // Métriques individuelles
  console.log(`\n  Métriques du LIC (17 modules) :`);
  console.log(`  ${"Métrique".padEnd(38)} ${"Score".padStart(8)}  Poids   Indicateur`);
  console.log(`  ${"─".repeat(68)}`);

  const metrics = [
    { label: "Variation des phrases (burstiness)", score: result.burstinessScore, id: "burstiness" },
    { label: "Diversité lexicale (vocabulary)", score: result.vocabularyScore, id: "vocabulary" },
    { label: "Répétition sémantique", score: result.semanticRepetitionScore, id: "semanticRepetition" },
    { label: "Équilibre paragraphes", score: result.paragraphBalanceScore, id: "paragraphBalance" },
    { label: "Transitions mécaniques", score: result.transitionScore, id: "transition" },
    { label: "Entropie lexicale", score: result.entropyScore, id: "entropy" },
    { label: "Ratio de compression", score: result.compressionRatioScore, id: "compressionRatio" },
    { label: "Loi de Zipf", score: result.zipfScore, id: "zipf" },
    { label: "Voix passive", score: result.passiveVoiceScore, id: "passiveVoice" },
    { label: "Perfection formelle", score: result.perfectionScore, id: "perfection" },
    { label: "Voix générique", score: result.voiceScore, id: "voice" },
    { label: "Perplexité", score: result.perplexityScore, id: "perplexity" },
    { label: "Profondeur", score: result.depthScore, id: "depth" },
    { label: "Structure", score: result.structureScore, id: "structure" },
    { label: "Personnalisation", score: result.personalizationScore, id: "personalization" },
    { label: "Paraphrase", score: result.paraphraseScore, id: "paraphrase" },
    { label: "Style", score: result.styleScore, id: "style" },
  ];

  for (const m of metrics) {
    const indicator = m.score > 50 ? "⚠ Signal IA" : "✅ Naturel";
    console.log(`  ${m.label.padEnd(38)} ${m.score.toFixed(1).padStart(8)}  ${indicator}`);
  }

  // Sous-scores humanisation
  console.log(`\n  Détection d'humanisation (12 sous-scores) :`);
  console.log(`  Score humanisation : ${result.humanizationScore.toFixed(1)} / 100`);
  if (result.humanizationDetection) {
    const hd = result.humanizationDetection;
    console.log(`  Classification     : ${hd.classification} (${result.classificationLabel})`);
    if (hd.subScores) {
      console.log(`\n  ${"Sous-score".padEnd(38)} ${"Valeur".padStart(10)}`);
      console.log(`  ${"─".repeat(50)}`);
      for (const [key, val] of Object.entries(hd.subScores)) {
        if (typeof val === "number") {
          console.log(`  ${key.padEnd(38)} ${val.toFixed(2).padStart(10)}`);
        }
      }
    }
  }

  // SUCKS Score
  console.log(`\n  SUCKS Score : ${result.sucksScore.toFixed(1)} / 100`);
  console.log(`  Patterns IA détectés : ${result.patternCount}`);

  // Forensics
  if (result.forensics) {
    console.log(`\n  Score Forensics : ${result.forensicsScore.toFixed(1)} / 100`);
  }

  // Top détails (preuves)
  console.log(`\n  Top preuves détectées :`);
  const topDetails = [...result.details].sort((a, b) => {
    const sevOrder = { high: 3, medium: 2, low: 1 };
    return (sevOrder[b.severity] ?? 0) - (sevOrder[a.severity] ?? 0);
  }).slice(0, 8);

  if (topDetails.length === 0) {
    console.log(`     Aucune preuve significative détectée.`);
  } else {
    for (const d of topDetails) {
      const sev = d.severity === "high" ? "🔴" : d.severity === "medium" ? "🟡" : "🟢";
      console.log(`     ${sev} [${d.category}] ${d.issue}`);
      if (d.explanation) {
        console.log(`        → ${d.explanation.substring(0, 120)}${d.explanation.length > 120 ? "..." : ""}`);
      }
    }
  }

  // Checklist
  const passed = result.checklist.filter(c => c.passed).length;
  const total = result.checklist.length;
  console.log(`\n  Checklist : ${passed}/${total} critères passés`);
  for (const item of result.checklist) {
    console.log(`     ${item.passed ? "✅" : "❌"} ${item.label}`);
  }

  return result;
}

/* ── Main ────────────────────────────────────────────────────────── */

console.log("╔══════════════════════════════════════════════════════════════════════════════╗");
console.log(`║           UNROBOT V2 — TEST COMPARATIF HUMAIN vs IA                            ║`);
console.log(`║           ${new Date().toISOString().padEnd(68)}║`);
console.log("╚══════════════════════════════════════════════════════════════════════════════╝");

const humanResult = runAnalysis("TEXT HUMAIN", HUMAN_PATH);
const iaResult = runAnalysis("TEXTE IA", IA_PATH);

/* ── Comparatif final ───────────────────────────────────────────── */

console.log(`\n\n${"═".repeat(76)}`);
console.log(`  RÉSUMÉ COMPARATIF`);
console.log(`${"═".repeat(76)}`);
console.log(`  ${"Indicateur".padEnd(40)} ${"Humain".padStart(12)} ${"IA".padStart(12)}`);
console.log(`  ${"─".repeat(64)}`);
console.log(`  ${"Score IA détecté".padEnd(40)} ${humanResult.score.toFixed(1).padStart(12)} ${iaResult.score.toFixed(1).padStart(12)}`);
console.log(`  ${"Classification".padEnd(40)} ${humanResult.classificationLabel.padStart(12)} ${iaResult.classificationLabel.padStart(12)}`);
console.log(`  ${"Score humanisation".padEnd(40)} ${humanResult.humanizationScore.toFixed(1).padStart(12)} ${iaResult.humanizationScore.toFixed(1).padStart(12)}`);
console.log(`  ${"SUCKS Score".padEnd(40)} ${humanResult.sucksScore.toFixed(1).padStart(12)} ${iaResult.sucksScore.toFixed(1).padStart(12)}`);
console.log(`  ${"Patterns IA".padEnd(40)} ${String(humanResult.patternCount).padStart(12)} ${String(iaResult.patternCount).padStart(12)}`);
console.log(`  ${"Score Forensics".padEnd(40)} ${humanResult.forensicsScore.toFixed(1).padStart(12)} ${iaResult.forensicsScore.toFixed(1).padStart(12)}`);
console.log(`  ${"Checklist passés".padEnd(40)} ${String(humanResult.checklist.filter(c=>c.passed).length + "/" + humanResult.checklist.length).padStart(12)} ${String(iaResult.checklist.filter(c=>c.passed).length + "/" + iaResult.checklist.length).padStart(12)}`);

// Verdict
const delta = iaResult.score - humanResult.score;
console.log(`\n  Écart de score : ${delta > 0 ? "+" : ""}${delta.toFixed(1)} points en faveur du label "texte IA"`);
if (iaResult.score > humanResult.score + 10) {
  console.log(`  ✅ VERDICT : L'application distingue correctement les deux textes.`);
} else if (iaResult.score > humanResult.score) {
  console.log(`  ⚠️  VERDICT : Distinction partielle — l'écart est faible.`);
} else {
  console.log(`  ❌ VERDICT : L'application n'a pas distingué les textes correctement.`);
}
console.log(`\n${"═".repeat(76)}\n`);