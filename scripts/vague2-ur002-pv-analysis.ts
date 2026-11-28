/**
 * Vague 2 — UR-002: Passive voice discriminator analysis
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
      if (e.text && typeof e.text === "string" && e.text.length > 50) {
        const key = e.label + ":" + e.text.slice(0, 100);
        if (!seen.has(key)) { seen.add(key); entries.push({ text: e.text, label: e.label }); }
      }
    }
  } catch {}
}

console.log(`\n=== Passive Voice Discriminator Analysis (${entries.length} texts) ===\n`);

// Collect all FP and FN with passive voice
interface Detail { label: string; classif: string; score: number; passiveVoice: number; forensics: number; perfection: number; personal: number; aiPhraseDens: number; voice: number; }

const fpList: Detail[] = [];
const fnList: Detail[] = [];
const fpPassiveValues: number[] = [];
const fnPassiveValues: number[] = [];

for (const entry of entries) {
  if (entry.label !== "human" && entry.label !== "ai") continue;
  const r = analyzeText(entry.text);
  const isFP = entry.label === "human" && r.classification === "ai";
  const isFN = entry.label === "ai" && r.classification === "human";
  if (!isFP && !isFN) continue;

  const d: Detail = {
    label: entry.label, classif: r.classification, score: r.score,
    passiveVoice: r.passiveVoiceScore, forensics: r.forensicsScore,
    perfection: r.perfectionScore, personal: r.personalizationScore,
    aiPhraseDens: r.humanizationDetection?.aiPhraseDensity ?? 0,
    voice: r.voiceScore,
  };

  if (isFP) { fpList.push(d); fpPassiveValues.push(d.passiveVoice); }
  if (isFN) { fnList.push(d); fnPassiveValues.push(d.passiveVoice); }
}

console.log(`FP (Human→AI): ${fpList.length}`);
console.log(`FN (AI→Human): ${fnList.length}`);

console.log(`\n--- FP Passive Voice Distribution ---`);
for (const d of fpList) {
  console.log(`  PV=${d.passiveVoice.toFixed(0).padStart(3)} forensics=${d.forensics.toFixed(0).padEnd(3)} personal=${d.personal.toFixed(0).padEnd(3)} score=${d.score.toFixed(1)}`);
}

console.log(`\n--- FN Passive Voice Distribution ---`);
for (const d of fnList) {
  console.log(`  PV=${d.passiveVoice.toFixed(0).padStart(3)} forensics=${d.forensics.toFixed(0).padEnd(3)} personal=${d.personal.toFixed(0).padEnd(3)} score=${d.score.toFixed(1)}`);
}

// Test thresholds
console.log(`\n--- THRESHOLD TESTS ---`);
const thresholds = [5, 8, 10, 12, 15, 18, 20];
for (const t of thresholds) {
  const fpCaught = fpList.filter(d => d.passiveVoice >= t).length;
  const fnCaught = fnList.filter(d => d.passiveVoice >= t).length;
  const safe = fnCaught === 0;
  console.log(`  ${safe ? "✅" : "❌"} passiveVoice >= ${String(t).padEnd(3)} | FP saved: ${fpCaught}/${fpList.length} | FN cost: ${fnCaught}/${fnList.length}`);
}

// Combined rules test
console.log(`\n--- COMBINED RULE TESTS ---`);
function testRule(name: string, pred: (d: Detail) => boolean) {
  const fpCaught = fpList.filter(pred).length;
  const fnCaught = fnList.filter(pred).length;
  const safe = fnCaught === 0;
  console.log(`  ${safe ? "✅" : "❌"} ${name.padEnd(60)} | FP+:${fpCaught}/${fpList.length} | FPcost:${fnCaught}/${fnList.length}`);
}

testRule("PV>=10 + forensics>50 + aiPhraseDens<5 + voice<5", d =>
  d.passiveVoice >= 10 && d.forensics > 50 && d.aiPhraseDens < 5 && d.voice < 5);
testRule("PV>=8 + forensics>50 + aiPhraseDens<5 + voice<5", d =>
  d.passiveVoice >= 8 && d.forensics > 50 && d.aiPhraseDens < 5 && d.voice < 5);
testRule("PV>=5 + forensics>60 + aiPhraseDens<5 + voice<5", d =>
  d.passiveVoice >= 5 && d.forensics > 60 && d.aiPhraseDens < 5 && d.voice < 5);
testRule("PV>=10 + forensics>40 + aiPhraseDens<5 + voice<5", d =>
  d.passiveVoice >= 10 && d.forensics > 40 && d.aiPhraseDens < 5 && d.voice < 5);
testRule("PV>=8 + forensics>40 + aiPhraseDens<5 + voice<5 + score<40", d =>
  d.passiveVoice >= 8 && d.forensics > 40 && d.aiPhraseDens < 5 && d.voice < 5 && d.score < 40);

console.log(`\n=== Complete ===\n`);