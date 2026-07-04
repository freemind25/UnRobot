/**
 * UR-002 — AI-labeled indeterminate texts analysis.
 * Ensures new human rules won't misclassify AI texts.
 *
 * Usage: npx tsx scripts/vague2-ur002-ai-analysis.ts
 */

import * as fs from "node:fs";
import * as path from "node:path";
import { analyzeText } from "../src/lib/textAnalysis";

const datasetsDir = path.resolve("public/datasets");
const allFiles = fs.readdirSync(datasetsDir).filter(f => f.endsWith(".json") && !f.includes("Master_Cleaned"));

let aiTexts: string[] = [];
for (const file of allFiles) {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(datasetsDir, file), "utf-8"));
    for (const entry of Array.isArray(raw) ? raw : [raw]) {
      if (entry.label === "ai" && entry.text && typeof entry.text === "string" && entry.text.length > 50) {
        aiTexts.push(entry.text);
      }
    }
  } catch {}
}

// Deduplicate
const seen = new Set<string>();
aiTexts = aiTexts.filter(t => {
  const key = t.slice(0, 100);
  if (seen.has(key)) return false;
  seen.add(key);
  return true;
});

console.log(`\n=== AI-Labeled Indeterminate Analysis (${aiTexts.length} AI texts) ===\n`);

// Count correctly classified AI
const aiCorrect: number[] = [];
const aiIndet: { text: string; score: number; personal: number; forensics: number; perfection: number; voice: number; depth: number }[] = [];

for (const text of aiTexts) {
  const r = analyzeText(text);
  if (r.classification === "ai") {
    aiCorrect.push(r.score);
  } else if (r.classification === "indeterminate") {
    aiIndet.push({
      text: text.slice(0, 80),
      score: r.score,
      personal: r.personalizationScore,
      forensics: r.forensicsScore,
      perfection: r.perfectionScore,
      voice: r.voiceScore,
      depth: r.depthScore,
    });
  }
}

console.log(`Correctly classified as AI: ${aiCorrect.length}`);
console.log(`Classified as indeterminate: ${aiIndet.length}`);

// Test if proposed human rules would misclassify AI texts
console.log("\n--- Proposed Human Rules Applied to AI Indeterminate Texts ---");

const ruleA = aiIndet.filter(t => t.score < 15 && t.forensics < 10 && t.personal > 60).length;
console.log(`  Rule (score<15 + forensics<10 + personal>60) → FALSE HUMAN: ${ruleA} / ${aiIndet.length}`);

const ruleB = aiIndet.filter(t => t.score < 25 && t.forensics < 5 && t.personal > 80 && t.voice < 3).length;
console.log(`  Rule (score<25 + forensics<5 + personal>80 + voice<3) → FALSE HUMAN: ${ruleB} / ${aiIndet.length}`);

const ruleC = aiIndet.filter(t => t.score < 20 && t.forensics < 10 && t.depth > 20 && t.personal > 70).length;
console.log(`  Rule (score<20 + forensics<10 + depth>20 + personal>70) → FALSE HUMAN: ${ruleC} / ${aiIndet.length}`);

// Key: check personal score distribution for AI texts
console.log("\n--- AI Indeterminate: personal score distribution ---");
const personalBuckets = [0, 20, 40, 60, 80, 100];
for (let i = 0; i < personalBuckets.length - 1; i++) {
  const count = aiIndet.filter(t => t.personal >= personalBuckets[i] && t.personal < personalBuckets[i+1]).length;
  console.log(`  personal [${personalBuckets[i]}-${personalBuckets[i+1]}): ${count}`);
}

// Check forensics distribution
console.log("\n--- AI Indeterminate: forensics score distribution ---");
const forensicsBuckets = [0, 10, 20, 50, 100];
for (let i = 0; i < forensicsBuckets.length - 1; i++) {
  const count = aiIndet.filter(t => t.forensics >= forensicsBuckets[i] && t.forensics < forensicsBuckets[i+1]).length;
  console.log(`  forensics [${forensicsBuckets[i]}-${forensicsBuckets[i+1]}): ${count}`);
}

// Score distribution
console.log("\n--- AI Indeterminate: score distribution ---");
const scoreBuckets = [5, 10, 15, 20, 25, 30, 40];
for (let i = 0; i < scoreBuckets.length - 1; i++) {
  const count = aiIndet.filter(t => t.score >= scoreBuckets[i] && t.score < scoreBuckets[i+1]).length;
  console.log(`  score [${scoreBuckets[i]}-${scoreBuckets[i+1]}): ${count}`);
}

// Show samples
console.log("\n--- Sample AI Indeterminate Texts ---");
for (const t of aiIndet.slice(0, 5)) {
  console.log(`  score=${t.score.toFixed(1)} personal=${t.personal.toFixed(0)} forensics=${t.forensics.toFixed(0)} perfection=${t.perfection.toFixed(0)} | ${t.text}`);
}

console.log("\n=== Analysis complete ===\n");