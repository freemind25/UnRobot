/**
 * UR-002 — Module-level analysis of indeterminate human-labeled texts.
 * Identifies which signals are available for new disambiguation rules.
 *
 * Usage: npx tsx scripts/vague2-ur002-module-analysis.ts
 */

import * as fs from "node:fs";
import * as path from "node:path";
import { analyzeText } from "../src/lib/textAnalysis";

interface DatasetEntry {
  text: string;
  label: string;
  [key: string]: unknown;
}

// Load datasets
const datasetsDir = path.resolve("public/datasets");
const files = fs.readdirSync(datasetsDir).filter(f => f.endsWith(".json") && f.includes("V1"));

let humanTexts: string[] = [];
for (const file of files) {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(datasetsDir, file), "utf-8"));
    for (const entry of Array.isArray(raw) ? raw : [raw]) {
      if (entry.label === "human" && entry.text && typeof entry.text === "string" && entry.text.length > 50) {
        humanTexts.push(entry.text);
      }
    }
  } catch {}
}

// Also add from other datasets with human labels
const allFiles = fs.readdirSync(datasetsDir).filter(f => f.endsWith(".json") && !f.includes("Master_Cleaned"));
for (const file of allFiles) {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(datasetsDir, file), "utf-8"));
    for (const entry of Array.isArray(raw) ? raw : [raw]) {
      if (entry.label === "human" && entry.text && typeof entry.text === "string" && entry.text.length > 50) {
        humanTexts.push(entry.text);
      }
    }
  } catch {}
}

// Deduplicate by first 100 chars
const seen = new Set<string>();
humanTexts = humanTexts.filter(t => {
  const key = t.slice(0, 100);
  if (seen.has(key)) return false;
  seen.add(key);
  return true;
});

console.log(`\n=== UR-002: Module Analysis of ${humanTexts.length} Human-Labeled Texts ===\n`);

// Categorize
const humanClassified: typeof humanTexts = [];
const indetTexts: { text: string; score: number; modules: Record<string, number> }[] = [];

for (const text of humanTexts) {
  const r = analyzeText(text);
  if (r.classification === "human") {
    humanClassified.push(text);
  } else if (r.classification === "indeterminate") {
    indetTexts.push({
      text: text.slice(0, 80),
      score: r.score,
      modules: {
        burstiness: r.burstinessScore,
        vocabulary: r.vocabularyScore,
        transition: r.transitionScore,
        perfection: r.perfectionScore,
        voice: r.voiceScore,
        perplexity: r.perplexityScore,
        depth: r.depthScore,
        structure: r.structureScore,
        repetition: r.semanticRepetitionScore,
        personal: r.personalizationScore,
        paraphrase: r.paraphraseScore,
        style: r.styleScore,
        forensics: r.forensicsScore,
        sentenceRhythm: r.sentenceRhythmScore ?? 0,
        structureRandomness: r.structureRandomnessScore ?? 0,
        humanNuance: r.humanNuanceScore ?? 0,
        toneVariation: r.toneVariationScore ?? 0,
      },
    });
  }
}

console.log(`Correctly classified as human: ${humanClassified.length}`);
console.log(`Classified as indeterminate:   ${indetTexts.length}`);
console.log(`Indeterminate rate:            ${humanTexts.length > 0 ? ((indetTexts.length / humanTexts.length) * 100).toFixed(1) : 0}%`);

// Module score statistics for indeterminate texts
if (indetTexts.length > 0) {
  console.log("\n--- Module Score Statistics (indeterminate human texts) ---");
  const moduleNames = Object.keys(indetTexts[0].modules);
  for (const mod of moduleNames) {
    const scores = indetTexts.map(t => t.modules[mod]).sort((a, b) => a - b);
    const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
    const median = scores[Math.floor(scores.length / 2)];
    const p25 = scores[Math.floor(scores.length * 0.25)];
    const p75 = scores[Math.floor(scores.length * 0.75)];
    const p90 = scores[Math.floor(scores.length * 0.9)];
    const max = scores[scores.length - 1];
    console.log(`  ${mod.padEnd(22)} | avg=${avg.toFixed(1).padStart(5)} | p25=${p25.toFixed(1).padStart(5)} | median=${median.toFixed(1).padStart(5)} | p75=${p75.toFixed(1).padStart(5)} | p90=${p90.toFixed(1).padStart(5)} | max=${max.toFixed(1).padEnd(5)}`);
  }

  // Count how many have various signal strengths
  console.log("\n--- Signal Availability ---");
  const countAbove = (mod: string, threshold: number) =>
    indetTexts.filter(t => t.modules[mod] > threshold).length;

  console.log(`  forensics < 10 (no IA fingerprint):      ${countAbove("forensics", 10) ? indetTexts.length - countAbove("forensics", 10) : indetTexts.length} / ${indetTexts.length}`);
  console.log(`  forensics < 5  (very clean):             ${indetTexts.filter(t => t.modules.forensics < 5).length} / ${indetTexts.length}`);
  console.log(`  perfection < 70 (not perfectly polished): ${indetTexts.filter(t => t.modules.perfection < 70).length} / ${indetTexts.length}`);
  console.log(`  perfection < 50 (noticeably imperfect):   ${indetTexts.filter(t => t.modules.perfection < 50).length} / ${indetTexts.length}`);
  console.log(`  voice < 5 (no generic voice):             ${indetTexts.filter(t => t.modules.voice < 5).length} / ${indetTexts.length}`);
  console.log(`  depth > 20 (some depth):                  ${countAbove("depth", 20)} / ${indetTexts.length}`);
  console.log(`  depth > 30 (moderate depth):              ${countAbove("depth", 30)} / ${indetTexts.length}`);
  console.log(`  personal > 5 (some personal markers):     ${countAbove("personal", 5)} / ${indetTexts.length}`);
  console.log(`  sentenceRhythm > 15 (some variation):     ${countAbove("sentenceRhythm", 15)} / ${indetTexts.length}`);
  console.log(`  structureRandomness > 10 (some structure randomness): ${countAbove("structureRandomness", 10)} / ${indetTexts.length}`);

  // Test potential new rules
  console.log("\n--- Potential New Rule Coverage ---");

  // Rule: Low AI score + low forensics + imperfect = human
  const rule1 = indetTexts.filter(t =>
    t.modules.forensics < 10 &&
    t.modules.perfection < 70 &&
    t.modules.voice < 5
  ).length;
  console.log(`  Rule A (forensics<10 + perfection<70 + voice<5): ${rule1} / ${indetTexts.length} (${((rule1/indetTexts.length)*100).toFixed(1)}%)`);

  // Rule: Low score + no AI signals at all
  const rule2 = indetTexts.filter(t =>
    t.modules.forensics < 5 &&
    t.modules.perfection < 60 &&
    t.modules.voice < 3 &&
    t.modules.paraphrase < 5
  ).length;
  console.log(`  Rule B (forensics<5 + perfection<60 + voice<3 + paraphrase<5): ${rule2} / ${indetTexts.length} (${((rule2/indetTexts.length)*100).toFixed(1)}%)`);

  // Rule: Some depth + low AI signals
  const rule3 = indetTexts.filter(t =>
    t.modules.depth > 20 &&
    t.modules.forensics < 10 &&
    t.modules.perfection < 80
  ).length;
  console.log(`  Rule C (depth>20 + forensics<10 + perfection<80): ${rule3} / ${indetTexts.length} (${((rule3/indetTexts.length)*100).toFixed(1)}%)`);

  // Rule: Any rhythm + low forensics
  const rule4 = indetTexts.filter(t =>
    t.modules.sentenceRhythm > 15 &&
    t.modules.forensics < 10
  ).length;
  console.log(`  Rule D (rhythm>15 + forensics<10): ${rule4} / ${indetTexts.length} (${((rule4/indetTexts.length)*100).toFixed(1)}%)`);

  // Rule: Low composite AI (no AI patterns at all)
  const rule5 = indetTexts.filter(t =>
    t.score < 15 &&
    t.modules.forensics < 10
  ).length;
  console.log(`  Rule E (score<15 + forensics<10): ${rule5} / ${indetTexts.length} (${((rule5/indetTexts.length)*100).toFixed(1)}%)`);

  // Show 5 sample indeterminate texts with full module detail
  console.log("\n--- Sample Indeterminate Human Texts (full detail) ---");
  for (const t of indetTexts.slice(0, 5)) {
    console.log(`\n  Score: ${t.score.toFixed(1)} | ${t.text}...`);
    for (const [mod, val] of Object.entries(t.modules)) {
      if (val > 0) console.log(`    ${mod.padEnd(22)} = ${val.toFixed(1)}`);
    }
  }
}

console.log("\n=== Analysis complete ===\n");