/**
 * UR-002 — Final safe rule analysis.
 * Tests rules with ZERO tolerance for AI false positives.
 *
 * Usage: npx tsx scripts/vague2-ur002-safe-rules.ts
 */

import * as fs from "node:fs";
import * as path from "node:path";
import { analyzeText } from "../src/lib/textAnalysis";

interface TextEntry { text: string; label: string; }

const datasetsDir = path.resolve("public/datasets");
const allFiles = fs.readdirSync(datasetsDir).filter(f => f.endsWith(".json") && !f.includes("Master_Cleaned"));

const entries: TextEntry[] = [];
const seen = new Set<string>();

for (const file of allFiles) {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(datasetsDir, file), "utf-8"));
    for (const e of Array.isArray(raw) ? raw : [raw]) {
      if (e.text && typeof e.text === "string" && e.text.length > 50 && (e.label === "human" || e.label === "ai")) {
        const key = e.label + ":" + e.text.slice(0, 100);
        if (!seen.has(key)) { seen.add(key); entries.push({ text: e.text, label: e.label }); }
      }
    }
  } catch {}
}

console.log(`\n=== UR-002: Safe Rule Analysis (${entries.length} texts: ${entries.filter(e=>e.label==='human').length}H / ${entries.filter(e=>e.label==='ai').length}AI) ===\n`);

// Analyze all and collect indeterminates with full scores
interface FullResult {
  label: string;
  score: number;
  classification: string;
  forensics: number;
  perfection: number;
  voice: number;
  personal: number;
  depth: number;
  perplexity: number;
  vocabulary: number;
  burstiness: number;
  style: number;
  transition: number;
  aiPhraseDensity: number;
  connectorOveruse: number;
  toneVariation: number;
  humanNuance: number;
  sentenceRhythm: number;
  structureRandomness: number;
}

const results: FullResult[] = [];

for (const entry of entries) {
  const r = analyzeText(entry.text);
  results.push({
    label: entry.label,
    score: r.score,
    classification: r.classification,
    forensics: r.forensicsScore,
    perfection: r.perfectionScore,
    voice: r.voiceScore,
    personal: r.personalizationScore,
    depth: r.depthScore,
    perplexity: r.perplexityScore,
    vocabulary: r.vocabularyScore,
    burstiness: r.burstinessScore,
    style: r.styleScore,
    transition: r.transitionScore,
    aiPhraseDensity: r.aiPhraseDensityScore ?? 0,
    connectorOveruse: r.connectorOveruseScore ?? 0,
    toneVariation: r.toneVariationScore ?? 0,
    humanNuance: r.humanNuanceScore ?? 0,
    sentenceRhythm: r.sentenceRhythmScore ?? 0,
    structureRandomness: r.structureRandomnessScore ?? 0,
  });
}

const humanIndet = results.filter(r => r.label === "human" && r.classification === "indeterminate");
const aiIndet = results.filter(r => r.label === "ai" && r.classification === "indeterminate");

console.log(`Human indeterminate: ${humanIndet.length}`);
console.log(`AI indeterminate:     ${aiIndet.length}`);

// Test rules with strict safety
function testRule(name: string, pred: (r: FullResult) => boolean) {
  const hCaught = humanIndet.filter(pred).length;
  const aFalsePos = aiIndet.filter(pred).length;
  const safe = aFalsePos === 0;
  console.log(`  ${safe ? "✅" : "❌"} ${name.padEnd(60)} | H+: ${String(hCaught).padStart(3)}/${humanIndet.length} | FP: ${aFalsePos}/${aiIndet.length}`);
}

console.log("\n--- Testing Rules (ZERO false-positive tolerance) ---\n");

testRule("score<10 + forensics<5 + aiPhraseDensity=0", r =>
  r.score < 10 && r.forensics < 5 && r.aiPhraseDensity === 0);

testRule("score<10 + forensics=0 + voice=0 + aiPhraseDensity=0", r =>
  r.score < 10 && r.forensics === 0 && r.voice === 0 && r.aiPhraseDensity === 0);

testRule("score<8 + forensics<10", r =>
  r.score < 8 && r.forensics < 10);

testRule("score<10 + forensics<5 + connectorOveruse=0 + voice=0", r =>
  r.score < 10 && r.forensics < 5 && r.connectorOveruse === 0 && r.voice === 0);

testRule("score<10 + forensics<3 + perfection<80", r =>
  r.score < 10 && r.forensics < 3 && r.perfection < 80);

testRule("score<12 + forensics=0 + voice=0 + aiPhraseDensity=0 + connectorOveruse=0", r =>
  r.score < 12 && r.forensics === 0 && r.voice === 0 && r.aiPhraseDensity === 0 && r.connectorOveruse === 0);

testRule("score<10 + forensics<5 + depth>10 + aiPhraseDensity=0", r =>
  r.score < 10 && r.forensics < 5 && r.depth > 10 && r.aiPhraseDensity === 0);

// Also check what AI indeterminate texts look like in detail
console.log("\n--- ALL AI Indeterminate Texts Detail ---");
for (const r of aiIndet) {
  console.log(`  score=${r.score.toFixed(1).padStart(5)} forensics=${r.forensics.toFixed(0).padEnd(3)} perfect=${r.perfection.toFixed(0).padEnd(3)} voice=${r.voice.toFixed(0).padEnd(3)} aiDens=${r.aiPhraseDensity.toFixed(0).padEnd(3)} connOver=${r.connectorOveruse.toFixed(0).padEnd(3)} depth=${r.depth.toFixed(0).padEnd(3)} | ${r.label}`);
}

console.log("\n=== Complete ===\n");