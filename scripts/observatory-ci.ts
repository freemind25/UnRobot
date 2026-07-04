/**
 * Observatory CI — Bridges the Observatory system into CI.
 *
 * 1. Captures knowledge state via knowledgeEvolution
 * 2. Runs legacy F1 benchmark on public/datasets/ (fallback until S-004/S-005 exist)
 * 3. Checks for regressions against previous snapshot
 * 4. Writes structured JSON to public/observatory-snapshot.json
 * 5. Exits 0 on success, 1 if F1 < 50
 *
 * Usage: npx tsx scripts/observatory-ci.ts
 */

import { readFileSync, readdirSync, existsSync, writeFileSync } from "fs";
import { join } from "path";
import { analyzeText } from "../src/lib/textAnalysis";
import { captureKnowledgeSnapshot } from "../src/lib/observatory/knowledgeEvolution";
import { knowledge } from "../src/lib/knowledge/registry";
import { DOMAIN_TEMPLATES } from "../src/lib/knowledge/domainTemplates";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Sample {
  text: string;
  label: string;
  addedAt?: string;
}

interface ConfusionMatrix {
  tp: number;
  tn: number;
  fp: number;
  fn: number;
}

interface ObservatorySnapshot {
  timestamp: string;
  version: string;
  knowledge: {
    totalMetrics: number;
    totalPatterns: number;
    totalRules: number;
    totalForensics: number;
    totalModes: number;
    totalDomains: number;
  };
  benchmark: {
    totalSamples: number;
    aiSamples: number;
    humanSamples: number;
    f1: number;
    precision: number;
    recall: number;
    accuracy: number;
    confusionMatrix: { tp: number; tn: number; fp: number; fn: number };
    excludedIndeterminate: number;
    excludedInsufficient: number;
  } | null;
}

// ---------------------------------------------------------------------------
// Benchmark helpers (inlined from benchmark-f1.ts — no import)
// ---------------------------------------------------------------------------

function isClassifiedAsAI(result: ReturnType<typeof analyzeText>): boolean {
  return result.classification === "ai";
}

function isExcludedFromF1(result: ReturnType<typeof analyzeText>): boolean {
  return result.classification === "indeterminate" || result.classification === "insufficient";
}

function loadDatasets(
  dir: string,
  minLen = 300,
): { samples: Sample[]; filesLoaded: number; filtered: number; duplicates: number } {
  const files = readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort();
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
      if (seen.has(key)) {
        dupes++;
        continue;
      }
      seen.add(key);
      samples.push(s);
    }
  }

  return {
    samples,
    filesLoaded: files.length,
    filtered: totalRaw - samples.length - dupes,
    duplicates: dupes,
  };
}

// ---------------------------------------------------------------------------
// Knowledge state capture
// ---------------------------------------------------------------------------

function captureKnowledgeStats() {
  const totalMetrics = Object.keys(knowledge.allMetrics()).length;
  const totalPatterns = knowledge.patterns().length;
  const totalRules = knowledge.allDetails().length + knowledge.checklist().length;
  const totalForensics = Object.keys(knowledge.forensics().indicators).length;
  const totalModes = Object.keys(knowledge.allModeProfiles()).length;
  const totalDomains = Object.keys(DOMAIN_TEMPLATES).length;

  return { totalMetrics, totalPatterns, totalRules, totalForensics, totalModes, totalDomains };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function main() {
  const version = "2.2.0"; // keep in sync with package.json
  const timestamp = new Date().toISOString();

  console.log("═".repeat(72));
  console.log("  OBSERVATORY CI — Knowledge Snapshot + Benchmark + Regression");
  console.log("═".repeat(72));

  // ── 1. Knowledge state ─────────────────────────────────────────────
  console.log("\n▸ Capturing knowledge state...");
  const knowledgeStats = captureKnowledgeStats();

  // Also capture via knowledgeEvolution for the scientific registry
  const evolutionPoint = captureKnowledgeSnapshot(version);
  console.log(`  Patterns   : ${evolutionPoint.patternCount}`);
  console.log(`  Metrics    : ${evolutionPoint.metricCount}`);
  console.log(`  Thresholds : ${evolutionPoint.thresholdCount}`);
  console.log(`  LIC Metrics: ${knowledgeStats.totalMetrics}`);
  console.log(`  LIC Rules  : ${knowledgeStats.totalRules}`);
  console.log(`  Forensics  : ${knowledgeStats.totalForensics}`);
  console.log(`  Modes      : ${knowledgeStats.totalModes}`);
  console.log(`  Domains    : ${knowledgeStats.totalDomains}`);

  // ── 2. Legacy benchmark (fallback) ─────────────────────────────────
  console.log("\n▸ Running legacy F1 benchmark on public/datasets/...");
  const MIN_TEXT_LENGTH = 150;
  const datasetsDir = "public/datasets";

  let benchmark: ObservatorySnapshot["benchmark"] = null;

  if (!existsSync(datasetsDir)) {
    console.log("  ⚠️  public/datasets/ not found — skipping benchmark");
  } else {
    const { samples, filesLoaded, filtered, duplicates } = loadDatasets(
      datasetsDir,
      MIN_TEXT_LENGTH,
    );
    const aiSamples = samples.filter((s) => s.label.toLowerCase() === "ai");
    const humanSamples = samples.filter((s) => s.label.toLowerCase() === "human");

    console.log(`  Datasets loaded   : ${filesLoaded} files`);
    console.log(`  Filtered (<${MIN_TEXT_LENGTH} chars): ${filtered}`);
    console.log(`  Duplicates removed: ${duplicates}`);
    console.log(`  Unique samples    : ${samples.length} (AI: ${aiSamples.length}, Human: ${humanSamples.length})`);

    if (samples.length === 0) {
      console.log("  ⚠️  No samples available — benchmark null");
    } else {
      const matrix: ConfusionMatrix = { tp: 0, tn: 0, fp: 0, fn: 0 };
      let excludedIndeterminate = 0;
      let excludedInsufficient = 0;

      const allSamples = [
        ...aiSamples.map((s) => ({ ...s, expectedIsAI: true })),
        ...humanSamples.map((s) => ({ ...s, expectedIsAI: false })),
      ];

      console.log("  Analyzing samples...");
      for (const sample of allSamples) {
        const result = analyzeText(sample.text);

        if (isExcludedFromF1(result)) {
          if (result.classification === "indeterminate") excludedIndeterminate++;
          else excludedInsufficient++;
          continue;
        }

        const predictedAI = isClassifiedAsAI(result);

        if (sample.expectedIsAI && predictedAI) matrix.tp++;
        else if (!sample.expectedIsAI && !predictedAI) matrix.tn++;
        else if (!sample.expectedIsAI && predictedAI) matrix.fp++;
        else matrix.fn++;
      }

      const evaluated = matrix.tp + matrix.tn + matrix.fp + matrix.fn;

      const accuracy = evaluated > 0 ? ((matrix.tp + matrix.tn) / evaluated) * 100 : 0;
      const precision =
        matrix.tp + matrix.fp > 0 ? (matrix.tp / (matrix.tp + matrix.fp)) * 100 : 0;
      const recall =
        matrix.tp + matrix.fn > 0 ? (matrix.tp / (matrix.tp + matrix.fn)) * 100 : 0;
      const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

      benchmark = {
        totalSamples: samples.length,
        aiSamples: aiSamples.length,
        humanSamples: humanSamples.length,
        f1: Math.round(f1 * 100) / 100,
        precision: Math.round(precision * 100) / 100,
        recall: Math.round(recall * 100) / 100,
        accuracy: Math.round(accuracy * 100) / 100,
        confusionMatrix: matrix,
        excludedIndeterminate,
        excludedInsufficient,
      };

      console.log(`\n  ── Confusion Matrix (on ${evaluated} evaluated) ──`);
      console.log(`  TP: ${matrix.tp}  FP: ${matrix.fp}`);
      console.log(`  FN: ${matrix.fn}  TN: ${matrix.tn}`);
      console.log(`  Excluded: ${excludedIndeterminate} indeterminate + ${excludedInsufficient} insufficient`);

      console.log(`\n  ── Metrics ──`);
      console.log(`  Accuracy  : ${accuracy.toFixed(1)}%`);
      console.log(`  Precision : ${precision.toFixed(1)}%`);
      console.log(`  Recall    : ${recall.toFixed(1)}%`);
      console.log(`  F1-Score  : ${f1.toFixed(1)}%`);
    }
  }

  // ── 3. Regression check against previous snapshot ──────────────────
  const snapshotPath = "public/observatory-snapshot.json";
  if (existsSync(snapshotPath) && benchmark) {
    try {
      const prevRaw = JSON.parse(readFileSync(snapshotPath, "utf-8")) as ObservatorySnapshot;
      if (prevRaw.benchmark) {
        const prevF1 = prevRaw.benchmark.f1;
        const delta = benchmark.f1 - prevF1;
        const dir = delta >= 0 ? "+" : "";
        console.log(`\n▸ Regression check (vs previous snapshot ${prevRaw.timestamp})`);
        console.log(`  Previous F1 : ${prevF1.toFixed(1)}%`);
        console.log(`  Current F1  : ${benchmark.f1.toFixed(1)}%`);
        console.log(`  Delta       : ${dir}${delta.toFixed(1)}pp`);
        if (delta < -2) {
          console.log(`  ⚠️  F1 regression detected (> -2pp)`);
        } else if (delta > 0) {
          console.log(`  ✅ F1 improved`);
        } else {
          console.log(`  ✅ F1 stable`);
        }
      }
    } catch {
      console.log("\n▸ Could not parse previous snapshot — skipping regression check");
    }
  }

  // ── 4. Build & write snapshot ───────────────────────────────────────
  const snapshot: ObservatorySnapshot = {
    timestamp,
    version,
    knowledge: knowledgeStats,
    benchmark,
  };

  writeFileSync(snapshotPath, JSON.stringify(snapshot, null, 2), "utf-8");
  console.log(`\n▸ Snapshot written to ${snapshotPath}`);

  // ── 5. Summary & exit code ──────────────────────────────────────────
  console.log(`\n${"═".repeat(72)}`);
  console.log("  OBSERVATORY CI SUMMARY");
  console.log(`${"═".repeat(72)}`);
  console.log(`  Version     : ${version}`);
  console.log(`  Timestamp   : ${timestamp}`);
  console.log(`  Knowledge   : ${knowledgeStats.totalMetrics} metrics, ${knowledgeStats.totalPatterns} patterns, ${knowledgeStats.totalRules} rules`);
  console.log(`  Forensics   : ${knowledgeStats.totalForensics} indicators`);
  console.log(`  Modes       : ${knowledgeStats.totalModes}`);
  console.log(`  Domains     : ${knowledgeStats.totalDomains}`);

  if (benchmark) {
    console.log(`  Benchmark   : F1=${benchmark.f1.toFixed(1)}% P=${benchmark.precision.toFixed(1)}% R=${benchmark.recall.toFixed(1)}% (n=${benchmark.totalSamples})`);

    if (benchmark.f1 >= 90) {
      console.log(`  🎉 F1 >= 90% — Target reached`);
    } else if (benchmark.f1 >= 75) {
      console.log(`  ⚠️  F1 >= 75% but below 90%`);
    } else if (benchmark.f1 >= 50) {
      console.log(`  ⚠️  F1 >= 50% but below 75% — adjustments needed`);
    } else {
      console.log(`  ❌ F1 < 50% — CI gate triggered`);
      console.log(`${"═".repeat(72)}`);
      process.exit(1);
    }
  } else {
    console.log("  Benchmark   : (no datasets available)");
  }

  console.log(`${"═".repeat(72)}`);
  console.log("  ✅ Observatory CI passed");
  console.log(`${"═".repeat(72)}`);
}

main();