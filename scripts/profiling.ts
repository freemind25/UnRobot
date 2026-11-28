/**
 * Profiling — Identification des goulots d'étranglement du pipeline.
 *
 * Chronomètre chaque composant majeur du pipeline d'analyse
 * sur 3 tailles de texte (100, 1 000, 10 000 mots).
 *
 * Usage: npx tsx scripts/profiling.ts
 */

import { analyzeText } from "../src/lib/textAnalysis";
import { analysisModules, runAllModules } from "../src/lib/analysisRegistry";
import { splitSentences } from "../src/lib/utils";
import { runPatternEngine } from "../src/lib/patternEngine";
import { detectHumanization } from "../src/lib/humanizationDetector";
import { runForensics } from "../src/lib/forensicsEngine";
import type { AnalysisContext } from "../src/lib/analysisRegistry";

/* ── Helpers ─────────────────────────────────────────────────────── */

function generateText(wordCount: number, sentenceLen = 18): string {
  const words = [
    "Le","système","analyse","chaque","phrase","pour","détecter",
    "les","motifs","caractéristiques","du","texte","généré","par",
    "intelligence","artificielle","Cette","approche","permet","une",
    "évaluation","précise","et","reproductible","des","différents",
    "indicateurs","linguistiques","utilisés","dans","le","domaine",
    "de","la","détection","automatique","contenu","numérique","données",
    "résultats","méthode","recherche","études","modèles","langage",
    "naturel","traitement","algorithme","performance","principale",
    "variable","paramètre","fonction","structure","composition","vocabulaire",
  ];
  const n = words.length;
  const sentences: string[] = [];
  let remaining = wordCount;

  while (remaining > 0) {
    const len = Math.min(sentenceLen + Math.floor(Math.random() * 8) - 4, remaining);
    const sentence = Array.from({ length: len }, () => words[Math.floor(Math.random() * n)]).join(" ");
    sentences.push(sentence.charAt(0).toUpperCase() + sentence.slice(1) + ".");
    remaining -= len;
  }

  return sentences.join(" ");
}

function buildContext(text: string): AnalysisContext {
  const sentences = splitSentences(text);
  const words = (text.match(/\b[a-zA-ZÀ-ÿ]+\b/g) ?? []).map(w => w.toLowerCase());
  const wordFreq = new Map<string, number>();
  for (const w of words) wordFreq.set(w, (wordFreq.get(w) || 0) + 1);
  const uniqueWords = new Set(words);
  return {
    sentences,
    words,
    sentenceLengths: sentences.map(s => s.split(/\s+/).length),
    wordFreq,
    uniqueWords,
    textLength: text.length,
  };
}

interface TimedStep {
  label: string;
  meanMs: number;
  minMs: number;
  maxMs: number;
  pctOfTotal: number;
}

function timeFn(fn: () => void, runs: number): { meanMs: number; minMs: number; maxMs: number } {
  // Warmup
  for (let i = 0; i < 2; i++) fn();
  const times: number[] = [];
  for (let i = 0; i < runs; i++) {
    const start = performance.now();
    fn();
    times.push(performance.now() - start);
  }
  return {
    meanMs: times.reduce((a, b) => a + b, 0) / times.length,
    minMs: Math.min(...times),
    maxMs: Math.max(...times),
  };
}

function profilePipeline(text: string, runs = 10): { totalMs: number; steps: TimedStep[] } {
  const ctx = buildContext(text);

  // Full pipeline
  const fullResult = timeFn(() => analyzeText(text), runs);
  const totalMs = fullResult.meanMs;

  const steps: TimedStep[] = [];

  // Aggregate: 17 modules
  const modResult = timeFn(() => runAllModules(text, ctx), runs);
  steps.push({ label: "17 Modules (total)", ...modResult, pctOfTotal: (modResult.meanMs / totalMs) * 100 });

  // Aggregate: Pattern engine
  const patResult = timeFn(() => runPatternEngine(text, ctx.sentences), runs);
  steps.push({ label: "Pattern Engine", ...patResult, pctOfTotal: (patResult.meanMs / totalMs) * 100 });

  // Aggregate: Humanization detector
  const humResult = timeFn(() => detectHumanization(text, ctx), runs);
  steps.push({ label: "Humanization Detector", ...humResult, pctOfTotal: (humResult.meanMs / totalMs) * 100 });

  // Aggregate: Forensics engine
  const forResult = timeFn(() => runForensics(text, ctx), runs);
  steps.push({ label: "Forensics Engine", ...forResult, pctOfTotal: (forResult.meanMs / totalMs) * 100 });

  // Individual modules
  const moduleResults: TimedStep[] = [];
  for (const mod of analysisModules) {
    const r = timeFn(() => mod.execute(text, ctx), runs);
    moduleResults.push({
      label: `  ↳ ${mod.id} (${mod.label})`,
      ...r,
      pctOfTotal: (r.meanMs / totalMs) * 100,
    });
  }

  moduleResults.sort((a, b) => b.meanMs - a.meanMs);

  // Top 5 individual modules
  const top5 = moduleResults.slice(0, 5);

  steps.push({ label: "", meanMs: 0, minMs: 0, maxMs: 0, pctOfTotal: 0 });
  steps.push({ label: "Top 5 modules individuels:", meanMs: 0, minMs: 0, maxMs: 0, pctOfTotal: 0 });
  steps.push(...top5);

  // Orchestration overhead (total - sum of measured parts)
  const measuredSum = modResult.meanMs + patResult.meanMs + humResult.meanMs + forResult.meanMs;
  const overhead = Math.max(0, totalMs - measuredSum);
  steps.push({ label: "", meanMs: 0, minMs: 0, maxMs: 0, pctOfTotal: 0 });
  steps.push({
    label: "Orchestration + autres",
    meanMs: overhead,
    minMs: overhead,
    maxMs: overhead,
    pctOfTotal: (overhead / totalMs) * 100,
  });

  return { totalMs, steps };
}

/* ── Report ──────────────────────────────────────────────────────── */

const SIZES = [
  { label: "Court (~100 mots)", words: 100 },
  { label: "Moyen (~1 000 mots)", words: 1_000 },
  { label: "Long (~10 000 mots)", words: 10_000 },
];

function printSection(sizeLabel: string, words: number) {
  const text = generateText(words);
  const { totalMs, steps } = profilePipeline(text, 10);

  console.log(`\n${"═".repeat(72)}`);
  console.log(`  ${sizeLabel} — ${words.toLocaleString("fr-FR")} mots`);
  console.log(`${"═".repeat(72)}`);
  console.log(`  Temps total pipeline : ${totalMs.toFixed(2)} ms\n`);

  console.log(`  ${"Composant".padEnd(48)} ${"Moy. (ms)".padStart(10)}  %total`);
  console.log(`  ${"─".repeat(64)}`);

  for (const step of steps) {
    if (step.label === "") {
      console.log();
      continue;
    }
    if (step.meanMs === 0 && step.pctOfTotal === 0) {
      console.log(`  ${step.label}`);
      continue;
    }
    const bar = "█".repeat(Math.min(Math.round(step.pctOfTotal / 2), 30));
    console.log(
      `  ${step.label.padEnd(48)} ${step.meanMs.toFixed(3).padStart(10)}  ${step.pctOfTotal.toFixed(1).padStart(5)}% ${bar}`
    );
  }

  // Bottleneck identification
  const bottlenecks = steps.filter(s => s.pctOfTotal > 15 && s.meanMs > 0.01);
  console.log(`\n  Goulots identifiés:`);
  if (bottlenecks.length === 0) {
    console.log(`     ✅ Aucun goulot — pipeline bien équilibré (< 15ms).`);
  } else {
    for (const b of bottlenecks) {
      console.log(`     ⚠️  ${b.label} → ${b.pctOfTotal.toFixed(1)}% du temps total`);
    }
  }
}

/* ── Main ────────────────────────────────────────────────────────── */

console.log("╔════════════════════════════════════════════════════════════════════════╗");
console.log("║           UNROBOT V2 — PIPELINE PROFILING REPORT                      ║");
console.log("║           Identification des goulots d'étranglement                  ║");
console.log("╚════════════════════════════════════════════════════════════════════════╝");
console.log(`  Date : ${new Date().toISOString()}`);
console.log(`  Itérations par mesure : 10 (+ 2 warmup)`);

for (const size of SIZES) {
  printSection(size.label, size.words);
}

console.log(`\n${"═".repeat(72)}`);
console.log(`  PROFILING TERMINÉ`);
console.log(`${"═".repeat(72)}\n`);