/**
 * Test fonctionnel complet — Compare un texte humain vs un texte IA
 * via le pipeline d'analyse UnRobot V2.
 *
 * Usage: npx tsx scripts/test-functional.ts
 */

import { analyzeText } from "../src/lib/textAnalysis";
import type { AIAnalysisResult } from "../src/lib/textAnalysis";
import { readFileSync } from "fs";

/* ── Chargement des textes ───────────────────────────────────────── */

const texteHumain = readFileSync("/home/z/my-project/upload/Humain.txt", "utf-8").trim();
const texteIA = readFileSync("/home/z/my-project/upload/IA.txt", "utf-8").trim();

/* ── Analyse ──────────────────────────────────────────────────────── */

console.log("Chargement du pipeline...");
const resultH: AIAnalysisResult = analyzeText(texteHumain);
const resultIA: AIAnalysisResult = analyzeText(texteIA);

/* ── Affichage ────────────────────────────────────────────────────── */

function bar(score: number, max = 100): string {
  const filled = Math.round(score / max * 30);
  return "█".repeat(filled) + "░".repeat(30 - filled);
}

function section(title: string) {
  console.log(`\n${"═".repeat(72)}`);
  console.log(`  ${title}`);
  console.log(`${"═".repeat(72)}`);
}

function compareLine(label: string, h: number, ia: number) {
  const diff = h - ia;
  const sign = diff > 0 ? "+" : "";
  console.log(
    `  ${label.padEnd(35)} ${String(h.toFixed(1)).padStart(6)}  ${String(ia.toFixed(1)).padStart(6)}  ${sign}${diff.toFixed(1).padStart(6)}`
  );
}

// ── Header ─────────────────────────────────────────────────────────

console.log("╔════════════════════════════════════════════════════════════════════════╗");
console.log("║         UNROBOT V2 — TEST FONCTIONNEL COMPARATIF                      ║");
console.log("║         Texte Humain vs Texte IA                                       ║");
console.log("╚════════════════════════════════════════════════════════════════════════╝");

// ── Textes analysés ────────────────────────────────────────────────

section("1. TEXTES ANALYSÉS");

console.log(`\n  📄 TEXTE HUMAIN (${texteHumain.length} car., ${(texteHumain.match(/\b\w+\b/g) ?? []).length} mots)`);
console.log(`     "${texteHumain.slice(0, 80)}..."`);

console.log(`\n  🤖 TEXTE IA (${texteIA.length} car., ${(texteIA.match(/\b\w+\b/g) ?? []).length} mots)`);
console.log(`     "${texteIA.slice(0, 80)}..."`);

// ── Scores principaux ──────────────────────────────────────────────

section("2. SCORES PRINCIPAUX");

console.log(`\n  ${"Métrique".padEnd(35)} {"Humain".padStart(8)}  {"IA".padStart(8)}  {"Delta".padStart(8)}`);
console.log(`  ${"─".repeat(65)}`);

compareLine("Score global IA", resultH.score, resultIA.score);
compareLine("Score SUCKS", resultH.sucksScore, resultIA.sucksScore);
compareLine("Score humanisation détectée", resultH.humanizationScore, resultIA.humanizationScore);
compareLine("Score forensique", resultH.forensicsScore, resultIA.forensicsScore);
compareLine("Nombre de patterns IA", resultH.patternCount, resultIA.patternCount);

// ── Classification ─────────────────────────────────────────────────

section("3. CLASSIFICATION");

console.log(`\n  Texte Humain  → ${resultH.classificationLabel} (${resultH.classification})`);
console.log(`  Texte IA      → ${resultIA.classificationLabel} (${resultIA.classification})`);

const hIsHuman = resultH.classification.includes("human");
const iaIsAI = resultIA.classification.includes("ai") || resultIA.classification.includes("generated") || resultIA.score > 50;
console.log(`\n  Détection correcte : ${hIsHuman && iaIsAI ? "✅ OUI" : "❌ NON"}`);

// ── 17 Modules LIC ────────────────────────────────────────────────

section("4. 17 MODULES LIC — COMPARAISON DÉTAILLÉE");

const modules = [
  ["burstiness", "Variation des phrases"],
  ["vocabulary", "Diversité lexicale"],
  ["transition", "Transitions mécaniques"],
  ["perfection", "Perfection formelle"],
  ["voice", "Voix générique"],
  ["perplexity", "Perplexité"],
  ["depth", "Profondeur"],
  ["structure", "Structure"],
  ["semanticRepetition", "Répétition sémantique"],
  ["personalization", "Personalisation"],
  ["paraphrase", "Paraphrase"],
  ["style", "Style"],
  ["paragraphBalance", "Équilibre paragraphes"],
  ["entropy", "Entropie lexicale"],
  ["compressionRatio", "Ratio de compression"],
  ["zipf", "Loi de Zipf"],
  ["passiveVoice", "Voix passive"],
];

console.log(`\n  ${"Module".padEnd(35)} {"H".padStart(8)}  {"IA".padStart(8)}  {"Delta".padStart(8)}  Indicateur`);
console.log(`  ${"─".repeat(85)}`);

const scoreMapH: Record<string, number> = {
  burstiness: resultH.burstinessScore,
  vocabulary: resultH.vocabularyScore,
  transition: resultH.transitionScore,
  perfection: resultH.perfectionScore,
  voice: resultH.voiceScore,
  perplexity: resultH.perplexityScore,
  depth: resultH.depthScore,
  structure: resultH.structureScore,
  semanticRepetition: resultH.semanticRepetitionScore,
  personalization: resultH.personalizationScore,
  paraphrase: resultH.paraphraseScore,
  style: resultH.styleScore,
  paragraphBalance: resultH.paragraphBalanceScore,
  entropy: resultH.entropyScore,
  compressionRatio: resultH.compressionRatioScore,
  zipf: resultH.zipfScore,
  passiveVoice: resultH.passiveVoiceScore,
};

const scoreMapIA: Record<string, number> = {
  burstiness: resultIA.burstinessScore,
  vocabulary: resultIA.vocabularyScore,
  transition: resultIA.transitionScore,
  perfection: resultIA.perfectionScore,
  voice: resultIA.voiceScore,
  perplexity: resultIA.perplexityScore,
  depth: resultIA.depthScore,
  structure: resultIA.structureScore,
  semanticRepetition: resultIA.semanticRepetitionScore,
  personalization: resultIA.personalizationScore,
  paraphrase: resultIA.paraphraseScore,
  style: resultIA.styleScore,
  paragraphBalance: resultIA.paragraphBalanceScore,
  entropy: resultIA.entropyScore,
  compressionRatio: resultIA.compressionRatioScore,
  zipf: resultIA.zipfScore,
  passiveVoice: resultIA.passiveVoiceScore,
};

for (const [id, label] of modules) {
  const h = scoreMapH[id] ?? 0;
  const ia = scoreMapIA[id] ?? 0;
  const diff = h - ia;
  const sign = diff > 0 ? "+" : "";
  // Différence significative = |delta| > 10
  const indicator = Math.abs(diff) > 10
    ? (diff > 0 ? "⚠️ IA plus fort" : "✅ Humain plus fort")
    : "≈ Neutre";
  console.log(
    `  ${label.padEnd(35)} ${String(h.toFixed(1)).padStart(8)}  ${String(ia.toFixed(1)).padStart(8)}  ${sign}${diff.toFixed(1).padStart(7)}  ${indicator}`
  );
}

// ── Détails / Preuves ─────────────────────────────────────────────

section("5. PREUVES DÉTECTÉES (Details)");

console.log(`\n  --- TEXTE HUMAIN (${resultH.details.length} preuves) ---`);
const hDetails = resultH.details.slice(0, 8);
for (const d of hDetails) {
  console.log(`  [${d.severity?.toUpperCase()}] ${d.category}: ${d.issue}`);
  if (d.explanation) console.log(`       → ${d.explanation.slice(0, 100)}`);
}

console.log(`\n  --- TEXTE IA (${resultIA.details.length} preuves) ---`);
const iaDetails = resultIA.details.slice(0, 8);
for (const d of iaDetails) {
  console.log(`  [${d.severity?.toUpperCase()}] ${d.category}: ${d.issue}`);
  if (d.explanation) console.log(`       → ${d.explanation.slice(0, 100)}`);
}

// ── Forensics ─────────────────────────────────────────────────────

section("6. FORENSICS");

if (resultH.forensics) {
  console.log(`\n  Texte Humain — Score forensique: ${resultH.forensicsScore.toFixed(1)}`);
  for (const ind of resultH.forensics.indicators) {
    console.log(`    • ${ind.label}: ${ind.value.toFixed(1)}/100 (seuil ${ind.threshold}) — ${ind.description}`);
  }
}

if (resultIA.forensics) {
  console.log(`\n  Texte IA — Score forensique: ${resultIA.forensicsScore.toFixed(1)}`);
  for (const ind of resultIA.forensics.indicators) {
    console.log(`    • ${ind.label}: ${ind.value.toFixed(1)}/100 (seuil ${ind.threshold}) — ${ind.description}`);
  }
}

// ── Humanization Detection ────────────────────────────────────────

section("7. HUMANIZATION DETECTION (12 sous-scores)");

const SUBSCORE_LABELS: Record<string, string> = {
  syntacticVariationScore: "Variation syntaxique",
  lexicalDiversityScore: "Diversité lexicale",
  sentenceRhythmScore: "Rythme des phrases",
  paragraphVarianceScore: "Variance paragraphes",
  connectorOveruseScore: "Surutilisation connecteurs",
  semanticPreservationScore: "Préservation sémantique",
  toneVariationScore: "Variation de ton",
  personalMarkerScore: "Marqueurs personnels",
  humanNuanceScore: "Nuance humaine",
  structureRandomnessScore: "Aléa structurel",
};

function printSubScores(label: string, det: NonNullable<AIAnalysisResult["humanizationDetection"]>) {
  console.log(`\n  ${label} — Probabilité: ${det.humanizationProbability.toFixed(1)}%`);
  for (const [key, niceName] of Object.entries(SUBSCORE_LABELS)) {
    const v = (det as Record<string, unknown>)[key] as number | undefined;
    if (v !== undefined) console.log(`    ${niceName.padEnd(30)} ${v.toFixed(1).padStart(6)}  ${bar(v)}`);
  }
}

if (resultH.humanizationDetection) printSubScores("Texte Humain", resultH.humanizationDetection);
if (resultIA.humanizationDetection) printSubScores("Texte IA", resultIA.humanizationDetection);

// ── Style Fingerprint ─────────────────────────────────────────────

section("8. STYLE FINGERPRINT");

console.log(`\n  ${"Indicateur".padEnd(25)} {"Humain".padStart(10)}  {"IA".padStart(10)}`);
console.log(`  ${"─".repeat(48)}`);
console.log(`  ${"Longueur moy. phrases".padEnd(25)} ${String(resultH.styleFingerprint.sentenceLength.toFixed(1)).padStart(10)}  ${String(resultIA.styleFingerprint.sentenceLength.toFixed(1)).padStart(10)}`);
console.log(`  ${"Densité vocabulaire".padEnd(25)} ${String(resultH.styleFingerprint.vocabularyDensity.toFixed(3)).padStart(10)}  ${String(resultIA.styleFingerprint.vocabularyDensity.toFixed(3)).padStart(10)}`);
console.log(`  ${"Taux connecteurs".padEnd(25)} ${String((resultH.styleFingerprint.connectorRate * 100).toFixed(1) + "%").padStart(10)}  ${String((resultIA.styleFingerprint.connectorRate * 100).toFixed(1) + "%").padStart(10)}`);
console.log(`  ${"Taux répétition".padEnd(25)} ${String((resultH.styleFingerprint.repetitionRate * 100).toFixed(1) + "%").padStart(10)}  ${String((resultIA.styleFingerprint.repetitionRate * 100).toFixed(1) + "%").padStart(10)}`);
console.log(`  ${"Complexité".padEnd(25)} ${String(resultH.styleFingerprint.complexity.toFixed(1)).padStart(10)}  ${String(resultIA.styleFingerprint.complexity.toFixed(1)).padStart(10)}`);
console.log(`  ${"Marqueurs personnels".padEnd(25)} ${String(resultH.styleFingerprint.personalMarkers.toFixed(1)).padStart(10)}  ${String(resultIA.styleFingerprint.personalMarkers.toFixed(1)).padStart(10)}`);

// ── Checklist ─────────────────────────────────────────────────────

section("9. CHECKLIST LIC");

const hPassed = resultH.checklist.filter(c => c.passed).length;
const iaPassed = resultIA.checklist.filter(c => c.passed).length;
console.log(`\n  Texte Humain : ${hPassed}/${resultH.checklist.length} vérifications passées`);
for (const c of resultH.checklist) console.log(`    ${c.passed ? "✅" : "❌"} ${c.label}`);

console.log(`\n  Texte IA : ${iaPassed}/${resultIA.checklist.length} vérifications passées`);
for (const c of resultIA.checklist) console.log(`    ${c.passed ? "✅" : "❌"} ${c.label}`);

// ── Verdict ───────────────────────────────────────────────────────

section("10. VERDICT FINAL");

const scoreDiff = resultIA.score - resultH.score;
console.log(`\n  Score IA (${resultIA.score.toFixed(1)}) - Score Humain (${resultH.score.toFixed(1)}) = ${scoreDiff > 0 ? "+" : ""}${scoreDiff.toFixed(1)}`);
console.log(`  Classification humain: ${resultH.classificationLabel}`);
console.log(`  Classification IA:     ${resultIA.classificationLabel}`);

// Test de validation
const tests: { name: string; pass: boolean }[] = [
  { name: "Score IA > Score Humain", pass: resultIA.score > resultH.score },
  { name: "Classification humain ≠ IA", pass: resultH.classification !== resultIA.classification },
  { name: "Score global dans [0-100]", pass: resultH.score >= 0 && resultH.score <= 100 && resultIA.score >= 0 && resultIA.score <= 100 },
  { name: "17 modules retournent des scores", pass: Object.values(scoreMapH).every(v => v >= 0 && v <= 100) && Object.values(scoreMapIA).every(v => v >= 0 && v <= 100) },
  { name: "Details non vides", pass: resultH.details.length > 0 && resultIA.details.length > 0 },
  { name: "Forensics présent", pass: resultH.forensics !== null && resultIA.forensics !== null },
  { name: "Humanization Detection présent", pass: resultH.humanizationDetection !== null && resultIA.humanizationDetection !== null },
  { name: "Checklist non vide", pass: resultH.checklist.length > 0 && resultIA.checklist.length > 0 },
  { name: "Style Fingerprint cohérent", pass: resultH.styleFingerprint.sentenceLength > 0 && resultIA.styleFingerprint.sentenceLength > 0 },
  { name: "Patterns IA détectés (texte IA)", pass: resultIA.patternCount > 0 || resultIA.score > 20 },
];

console.log(`\n  ${"Test".padEnd(45)} Résultat`);
console.log(`  ${"─".repeat(55)}`);
for (const t of tests) {
  console.log(`  ${t.name.padEnd(45)} ${t.pass ? "✅ PASS" : "❌ FAIL"}`);
}

const passed = tests.filter(t => t.pass).length;
console.log(`\n  Résultat : ${passed}/${tests.length} tests passent`);

if (passed === tests.length) {
  console.log(`\n  🎉 TOUS LES TESTS FONCTIONNELS PASSENT — Application opérationnelle.`);
} else {
  console.log(`\n  ⚠️  ${tests.length - passed} test(s) en échec — investigation nécessaire.`);
}