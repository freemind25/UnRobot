/**
 * Diagnostic FP résiduels — vérifie humanNuanceScore et autres sous-scores.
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

console.log("═".repeat(90));
console.log("  DIAGNOSTIC FP RÉSIDUELS — Sous-scores complets");
console.log("═".repeat(90));

for (const s of samples) {
  if (s.label.toLowerCase() !== "human") continue;
  const r = analyzeText(s.text);
  if (r.classification !== "ai") continue;

  console.log(`\n  score=${r.score} forensics=${r.forensicsScore} perfection=${r.perfectionScore} voice=${r.voiceScore}`);
  console.log(`  classLabel: ${r.classificationLabel}`);
  if (r.humanizationDetection) {
    const h = r.humanizationDetection;
    console.log(`  humanNuance=${h.humanNuanceScore}  toneVar=${h.toneVariationScore}  rhythm=${h.sentenceRhythmScore}`);
    console.log(`  aiPhraseDensity=${h.aiPhraseDensity}  humanProb=${h.humanizationProbability}`);
    console.log(`  connectorOveruse=${h.connectorOveruseScore}  personalMarker=${h.personalMarkerScore}`);
    console.log(`  structureRandom=${h.structureRandomnessScore}  semanticPreserv=${h.semanticPreservationScore}`);
  }
  console.log(`  text: "${s.text.slice(0, 120)}..."`);
}

// Also check: AI texts caught by forensics — what's their humanNuanceScore?
console.log(`\n${"═".repeat(90)}`);
console.log("  COMPARAISON: IA texts catchés par forensics — humanNuanceScore");
console.log("═".repeat(90));

let aiForensicsCount = 0;
for (const s of samples) {
  if (s.label.toLowerCase() !== "ai") continue;
  const r = analyzeText(s.text);
  if (r.classification !== "ai") continue;
  if (!r.classificationLabel.includes("forensiqu")) continue;
  aiForensicsCount++;
  if (r.humanizationDetection && aiForensicsCount <= 10) {
    console.log(`  score=${r.score} forensics=${r.forensicsScore} perfection=${r.perfectionScore} humanNuance=${r.humanizationDetection.humanNuanceScore}`);
  }
}
console.log(`  Total IA par forensics: ${aiForensicsCount}`);