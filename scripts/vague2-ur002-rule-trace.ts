/**
 * Vague 2 — UR-002: Rule trigger analysis
 * Traces which classification rule fires for each text.
 */

import * as fs from "node:fs";
import * as path from "node:path";
import { analyzeText } from "../src/lib/textAnalysis";
import { knowledge } from "../src/lib/knowledge/registry";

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

console.log(`\n=== Rule Trigger Analysis (${entries.length} texts) ===\n`);

// Import the classify logic to trace rules
import { splitSentences } from "../src/lib/utils";

function cmp(val: number, op: string, target: number): boolean {
  switch (op) {
    case ">": return val > target;
    case "<": return val < target;
    case ">=": return val >= target;
    case "<=": return val <= target;
    default: return false;
  }
}

// Manually replicate the composite counting
function getCompositeScores(r: ReturnType<typeof analyzeText>) {
  const hd = r.humanizationDetection;
  let compositeWeakAI = 0;
  if (r.perfectionScore > 95) compositeWeakAI++;
  if (r.forensicsScore > 50) compositeWeakAI++;
  if ((hd?.lexicalDiversityScore ?? 0) > 80) compositeWeakAI++;
  if ((hd?.aiPhraseDensity ?? 0) > 0) compositeWeakAI++;
  if ((hd?.structureRandomnessScore ?? 0) < 10) compositeWeakAI++;
  if ((hd?.personalMarkerScore ?? 0) === 0) compositeWeakAI++;
  if (r.vocabularyScore < 10) compositeWeakAI++;
  if (r.depthScore < 30) compositeWeakAI++;
  if ((hd?.toneVariationScore ?? 0) === 0) compositeWeakAI++;
  if ((hd?.humanNuanceScore ?? 0) === 0) compositeWeakAI++;

  let compositeWeakHuman = 0;
  if ((hd?.structureRandomnessScore ?? 0) > 30) compositeWeakHuman++;
  if ((hd?.sentenceRhythmScore ?? 0) > 30) compositeWeakHuman++;
  if ((hd?.personalMarkerScore ?? 0) > 10) compositeWeakHuman++;
  if ((hd?.humanNuanceScore ?? 0) > 10) compositeWeakHuman++;
  if (r.vocabularyScore > 15) compositeWeakHuman++;
  if (r.depthScore > 40) compositeWeakHuman++;

  return { compositeWeakAI, compositeWeakHuman };
}

const rules = knowledge.humanization().classificationRules;

interface MisResult {
  label: string;
  classification: string;
  score: number;
  triggeredRule: string;
  compositeWeakAI: number;
  compositeWeakHuman: number;
  forensics: number;
  perfection: number;
  personal: number;
  depth: number;
}

const misclassified: MisResult[] = [];

for (const entry of entries) {
  if (entry.label !== "human" && entry.label !== "ai") continue;
  const r = analyzeText(entry.text);
  const isMis = (entry.label === "human" && r.classification === "ai") ||
                (entry.label === "ai" && r.classification === "human");
  if (!isMis) continue;

  const { compositeWeakAI, compositeWeakHuman } = getCompositeScores(r);

  // Find which rule triggered
  const scores: Record<string, number> = {
    syntacticVariationScore: r.humanizationDetection?.syntacticVariationScore ?? 0,
    lexicalDiversityScore: r.humanizationDetection?.lexicalDiversityScore ?? 0,
    sentenceRhythmScore: r.humanizationDetection?.sentenceRhythmScore ?? 0,
    paragraphVarianceScore: r.humanizationDetection?.paragraphVarianceScore ?? 0,
    aiPhraseDensity: r.humanizationDetection?.aiPhraseDensity ?? 0,
    connectorOveruseScore: r.humanizationDetection?.connectorOveruseScore ?? 0,
    semanticPreservationScore: r.humanizationDetection?.semanticPreservationScore ?? 0,
    toneVariationScore: r.humanizationDetection?.toneVariationScore ?? 0,
    personalMarkerScore: r.humanizationDetection?.personalMarkerScore ?? 0,
    humanNuanceScore: r.humanizationDetection?.humanNuanceScore ?? 0,
    structureRandomnessScore: r.humanizationDetection?.structureRandomnessScore ?? 0,
    humanizationLikelihood: r.humanizationDetection?.humanizationLikelihood ?? 0,
    aiScore: r.score,
    forensicsScore: r.forensicsScore,
    perfectionScore: r.perfectionScore,
    voiceScore: r.voiceScore,
    depthScore: r.depthScore,
    vocabularyScore: r.vocabularyScore,
    personalizationScore: r.personalizationScore,
    perplexityScore: r.perplexityScore,
    humanizationProbability: r.humanizationDetection?.humanizationProbability ?? 0,
    compositeWeakAI,
    compositeWeakHuman,
  };

  let triggeredRule = "fallback (human)";
  for (const rule of rules) {
    if (!rule.conditions.every(c => cmp(scores[c.score] ?? 0, c.op, c.value))) continue;
    if (rule.confirmConditions && !rule.confirmConditions.some(c => cmp(scores[c.score] ?? 0, c.op, c.value))) continue;
    triggeredRule = `${rule.name} → ${rule.classification}`;
    break;
  }

  misclassified.push({
    label: entry.label,
    classification: r.classification,
    score: r.score,
    triggeredRule,
    compositeWeakAI,
    compositeWeakHuman,
    forensics: r.forensicsScore,
    perfection: r.perfectionScore,
    personal: r.personalizationScore,
    depth: r.depthScore,
  });
}

// Report
const fp = misclassified.filter(r => r.label === "human");
const fn = misclassified.filter(r => r.label === "ai");

console.log(`FALSE POSITIVES (Human→AI): ${fp.length}`);
const fpRuleCounts = new Map<string, number>();
for (const r of fp) {
  fpRuleCounts.set(r.triggeredRule, (fpRuleCounts.get(r.triggeredRule) ?? 0) + 1);
}
for (const [rule, count] of [...fpRuleCounts.entries()].sort((a,b) => b[1]-a[1])) {
  console.log(`  ${rule.padEnd(60)} ${count}`);
}

console.log(`\nFALSE NEGATIVES (AI→Human): ${fn.length}`);
const fnRuleCounts = new Map<string, number>();
for (const r of fn) {
  fnRuleCounts.set(r.triggeredRule, (fnRuleCounts.get(r.triggeredRule) ?? 0) + 1);
}
for (const [rule, count] of [...fnRuleCounts.entries()].sort((a,b) => b[1]-a[1])) {
  console.log(`  ${rule.padEnd(60)} ${count}`);
}

// Detailed FP breakdown
console.log(`\n--- FP DETAIL ---`);
for (const r of fp) {
  console.log(`  score=${r.score.toFixed(1).padStart(5)} cAI=${r.compositeWeakAI} cH=${r.compositeWeakHuman} forensics=${r.forensics.toFixed(0)} perfect=${r.perfection.toFixed(0)} personal=${r.personal.toFixed(0)} depth=${r.depth.toFixed(0)} | ${r.triggeredRule}`);
}

console.log(`\n--- FN DETAIL (first 15) ---`);
for (const r of fn.slice(0, 15)) {
  console.log(`  score=${r.score.toFixed(1).padStart(5)} cAI=${r.compositeWeakAI} cH=${r.compositeWeakHuman} forensics=${r.forensics.toFixed(0)} perfect=${r.perfection.toFixed(0)} personal=${r.personal.toFixed(0)} depth=${r.depth.toFixed(0)} | ${r.triggeredRule}`);
}

console.log(`\n=== Complete ===\n`);