/**
 * Diagnostic — Identifie quelle règle de classification se déclenche pour chaque texte.
 * Utilisé pour comprendre les faux positifs/négatifs.
 *
 * Usage: npx tsx scripts/diagnostic-rules.ts
 */

import { analyzeText } from "../src/lib/textAnalysis";
import { readFileSync, readdirSync } from "fs";
import { join } from "path";

interface Sample { text: string; label: string; }

function loadDatasets(dir: string, minLen = 150) {
  const files = readdirSync(dir).filter(f => f.endsWith(".json")).sort();
  const seen = new Set<string>();
  const samples: Sample[] = [];
  for (const file of files) {
    const raw = JSON.parse(readFileSync(join(dir, file), "utf-8"));
    const items: Sample[] = Array.isArray(raw) ? raw : [raw];
    for (const s of items) {
      if (!s.text || !s.label || s.text.length < minLen) continue;
      const key = s.text.slice(0, 100) + "|" + s.label;
      if (seen.has(key)) continue;
      seen.add(key);
      samples.push(s);
    }
  }
  return samples;
}

const samples = loadDatasets("public/datasets");

console.log("═".repeat(80));
console.log("  DIAGNOSTIC — RÈGLE DE CLASSIFICATION PAR TEXTE (FP et FN uniquement)");
console.log("═".repeat(80));

for (const s of samples) {
  const r = analyzeText(s.text);
  const isAI = s.label.toLowerCase() === "ai";
  const predictedAI = r.classification === "ai";
  const isExcluded = r.classification === "indeterminate" || r.classification === "insufficient";

  // Only show FP, FN, and newly excluded
  const isFP = !isAI && predictedAI;
  const isFN = isAI && !predictedAI && !isExcluded;
  const isExcludedAI = isAI && isExcluded;
  const isExcludedHuman = !isAI && isExcluded;

  if (isFP) {
    console.log(`\n  [FP] score=${r.score.toFixed(0)} class="${r.classification}"`);
    console.log(`       label: ${r.classificationLabel}`);
    console.log(`       text: "${s.text.slice(0, 90)}..."`);
    // Show key sub-scores
    if (r.humanizationDetection) {
      const h = r.humanizationDetection;
      console.log(`       forensics=${r.forensicsScore} perfection=${r.perfectionScore} voice=${r.voiceScore}`);
      console.log(`       aiPhraseDensity=${h.aiPhraseDensity} humanProb=${h.humanizationProbability} toneVar=${h.toneVariationScore} rhythm=${h.sentenceRhythmScore}`);
    }
  } else if (isFN) {
    console.log(`\n  [FN] score=${r.score.toFixed(0)} class="${r.classification}"`);
    console.log(`       text: "${s.text.slice(0, 90)}..."`);
  }
}

// Summary of rule triggering for FP
console.log(`\n${"═".repeat(80)}`);
console.log("  RÉSUMÉ DES RÈGLES POUR LES FP");
console.log("═".repeat(80));

const ruleCounts: Record<string, number> = {};
for (const s of samples) {
  if (s.label.toLowerCase() !== "human") continue;
  const r = analyzeText(s.text);
  if (r.classification === "ai") {
    // Extract rule name from label
    const ruleName = r.classificationLabel.split("—")[0].trim();
    ruleCounts[ruleName] = (ruleCounts[ruleName] || 0) + 1;
  }
}
for (const [rule, count] of Object.entries(ruleCounts).sort((a, b) => b[1] - a[1])) {
  console.log(`  ${rule.padEnd(45)} ${count} FP`);
}