/**
 * Vague 2 — UR-002: Comprehensive Indeterminate Zone Diagnostic
 *
 * Loads all datasets, runs analysis on each text, and reports:
 * - Classification distribution per dataset
 * - Indeterminate rate
 * - Misclassification rate (vs label)
 * - Per-module scores for indeterminate texts
 *
 * Usage: npx tsx scripts/vague2-ur002-diagnostic.ts
 */

import * as fs from "node:fs";
import * as path from "node:path";
import { analyzeText } from "../src/lib/textAnalysis";

interface DatasetEntry {
  text: string;
  label: string;
  [key: string]: unknown;
}

// ── Load all datasets ──────────────────────────────────────────────

const datasetsDir = path.resolve("public/datasets");
const files = fs
  .readdirSync(datasetsDir)
  .filter((f) => f.endsWith(".json") && !f.includes("Master_Cleaned"))
  .sort();

const allEntries: { text: string; label: string; dataset: string }[] = [];

for (const file of files) {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(datasetsDir, file), "utf-8"));
    const entries = Array.isArray(raw) ? raw : [raw];
    for (const entry of entries) {
      if (entry.text && typeof entry.text === "string" && entry.text.length > 20) {
        allEntries.push({
          text: entry.text,
          label: entry.label || "unknown",
          dataset: file,
        });
      }
    }
  } catch {
    console.warn(`  ⚠ Could not load ${file}`);
  }
}

console.log(`Loaded ${allEntries.length} texts from ${files.length} datasets\n`);

// ── Analyze all ────────────────────────────────────────────────────

interface Result {
  text: string;
  label: string;
  dataset: string;
  score: number;
  classification: string;
}

const results: Result[] = [];
let processed = 0;

for (const entry of allEntries) {
  try {
    const r = analyzeText(entry.text);
    results.push({
      text: entry.text.slice(0, 80) + (entry.text.length > 80 ? "..." : ""),
      label: entry.label,
      dataset: entry.dataset,
      score: r.score,
      classification: r.classification,
    });
  } catch (e) {
    console.warn(`  Error analyzing text from ${entry.dataset}: ${e}`);
  }
  processed++;
  if (processed % 100 === 0) {
    console.log(`  Analyzed ${processed}/${allEntries.length}...`);
  }
}

// ── Report ──────────────────────────────────────────────────────────

console.log("\n" + "═".repeat(70));
console.log("  UR-002 — COMPREHENSIVE INDETERMINATE ZONE DIAGNOSTIC");
console.log("═".repeat(70));

// Overall classification distribution
const counts = { human: 0, ai: 0, indeterminate: 0, insufficient: 0 };
for (const r of results) {
  counts[r.classification as keyof typeof counts]++;
}

console.log(`\n  Total analyzed: ${results.length}`);
console.log(`  Human:          ${counts.human} (${((counts.human / results.length) * 100).toFixed(1)}%)`);
console.log(`  AI:             ${counts.ai} (${((counts.ai / results.length) * 100).toFixed(1)}%)`);
console.log(`  Indeterminate:  ${counts.indeterminate} (${((counts.indeterminate / results.length) * 100).toFixed(1)}%)`);
console.log(`  Insufficient:   ${counts.insufficient} (${((counts.insufficient / results.length) * 100).toFixed(1)}%)`);

// Per-label accuracy
console.log("\n  " + "─".repeat(60));
console.log("  ACCURACY vs LABEL");

const labelGroups = new Map<string, Result[]>();
for (const r of results) {
  if (!labelGroups.has(r.label)) labelGroups.set(r.label, []);
  labelGroups.get(r.label)!.push(r);
}

for (const [label, entries] of labelGroups) {
  const total = entries.length;
  const correct =
    label === "human"
      ? entries.filter((e) => e.classification === "human").length
      : entries.filter((e) => e.classification === "ai").length;
  const indet = entries.filter((e) => e.classification === "indeterminate").length;
  const insuf = entries.filter((e) => e.classification === "insufficient").length;
  const accuracy = total > 0 ? ((correct / total) * 100).toFixed(1) : "N/A";

  console.log(
    `  ${label.padEnd(15)} | n=${String(total).padStart(4)} | correct=${String(correct).padStart(4)} (${accuracy}%) | indet=${indet} | insuf=${insuf}`
  );
}

// Indeterminate details
console.log("\n  " + "─".repeat(60));
console.log("  INDETERMINATE TEXTS (sample, max 20)");

const indets = results.filter((r) => r.classification === "indeterminate");
for (const r of indets.slice(0, 20)) {
  console.log(`  score=${r.score.toFixed(1).padStart(5)} | label=${r.label.padEnd(10)} | ${r.text}`);
}

// Per-dataset breakdown
console.log("\n  " + "─".repeat(60));
console.log("  PER-DATASET BREAKDOWN");

const datasetGroups = new Map<string, Result[]>();
for (const r of results) {
  if (!datasetGroups.has(r.dataset)) datasetGroups.set(r.dataset, []);
  datasetGroups.get(r.dataset)!.push(r);
}

for (const [ds, entries] of datasetGroups) {
  const h = entries.filter((e) => e.classification === "human").length;
  const a = entries.filter((e) => e.classification === "ai").length;
  const i = entries.filter((e) => e.classification === "indeterminate").length;
  const s = entries.filter((e) => e.classification === "insufficient").length;
  const avgScore = entries.reduce((sum, e) => sum + e.score, 0) / entries.length;
  console.log(
    `  ${ds.replace("UnRobot_", "").replace(".json", "").padEnd(40)} | n=${String(entries.length).padStart(4)} | avg=${avgScore.toFixed(1).padStart(5)} | H:${String(h).padStart(3)} A:${String(a).padStart(3)} I:${String(i).padStart(2)} S:${String(s).padStart(2)}`
  );
}

// Score distribution
console.log("\n  " + "─".repeat(60));
console.log("  SCORE DISTRIBUTION");

const ranges = [
  [0, 5, "[0-5]   Insufficient"],
  [5, 15, "[5-15]  Likely Human"],
  [15, 30, "[15-30] Mixed/Low AI"],
  [30, 50, "[30-50] Indeterminate zone"],
  [50, 70, "[50-70] Moderate AI"],
  [70, 85, "[70-85] High AI"],
  [85, 101, "[85-100] Very High AI"],
];

for (const [min, max, label] of ranges) {
  const count = results.filter((r) => r.score >= min && r.score < max).length;
  const pct = ((count / results.length) * 100).toFixed(1);
  const bar = "█".repeat(Math.round(count / results.length * 50));
  console.log(`  ${label.padEnd(25)} | ${String(count).padStart(4)} (${pct.padStart(5)}%) ${bar}`);
}

console.log("\n  Diagnostic complete.");