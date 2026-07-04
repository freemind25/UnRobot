/**
 * Vague 2 — UR-002: Deep Misclassification Analysis
 *
 * Focuses on:
 * 1. Misclassified humans (label=human, class=ai)
 * 2. Misclassified AIs (label=ai, class=human)
 * 3. Score distribution of misclassified texts
 * 4. Module-level signal analysis
 * 5. Identifies threshold adjustments needed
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

console.log(`\n=== Deep Misclassification Analysis (${entries.length} texts) ===\n`);

interface FullResult {
  label: string;
  dataset?: string;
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
  structure: number;
  paraphrase: number;
  semanticRep: number;
  passiveVoice: number;
  humanizationProb: number;
  aiPhraseDensity: number;
  connectorOveruse: number;
  toneVariation: number;
  humanNuance: number;
  sentenceRhythm: number;
  structureRandomness: number;
  personalMarker: number;
  lexicalDiversity: number;
}

const results: FullResult[] = [];
let idx = 0;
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
    structure: r.structureScore,
    paraphrase: r.paraphraseScore,
    semanticRep: r.semanticRepetitionScore,
    passiveVoice: r.passiveVoiceScore,
    humanizationProb: r.humanizationDetection?.humanizationProbability ?? 0,
    aiPhraseDensity: r.humanizationDetection?.aiPhraseDensity ?? 0,
    connectorOveruse: r.humanizationDetection?.connectorOveruseScore ?? 0,
    toneVariation: r.humanizationDetection?.toneVariationScore ?? 0,
    humanNuance: r.humanizationDetection?.humanNuanceScore ?? 0,
    sentenceRhythm: r.humanizationDetection?.sentenceRhythmScore ?? 0,
    structureRandomness: r.humanizationDetection?.structureRandomnessScore ?? 0,
    personalMarker: r.humanizationDetection?.personalMarkerScore ?? 0,
    lexicalDiversity: r.humanizationDetection?.lexicalDiversityScore ?? 0,
  });
  idx++;
  if (idx % 500 === 0) console.log(`  Analyzed ${idx}/${entries.length}...`);
}

// Filter to only human/ai labels (exclude ai_humanized, ai_paraphrased for accuracy calc)
const validResults = results.filter(r => r.label === "human" || r.label === "ai");
const humanResults = validResults.filter(r => r.label === "human");
const aiResults = validResults.filter(r => r.label === "ai");

// 1. Misclassification summary
const humanFalsePos = humanResults.filter(r => r.classification === "ai");
const aiFalseNeg = aiResults.filter(r => r.classification === "human");
const humanCorrect = humanResults.filter(r => r.classification === "human");
const aiCorrect = aiResults.filter(r => r.classification === "ai");

console.log(`\n--- MISCLASSIFICATION SUMMARY ---`);
console.log(`Human texts:     ${humanResults.length}`);
console.log(`  Correct (H):   ${humanCorrect.length} (${(humanCorrect.length/humanResults.length*100).toFixed(1)}%)`);
console.log(`  FP  (H→AI):    ${humanFalsePos.length} (${(humanFalsePos.length/humanResults.length*100).toFixed(1)}%)`);
console.log(`  Insufficient:  ${humanResults.filter(r=>r.classification==="insufficient").length}`);
console.log(`AI texts:        ${aiResults.length}`);
console.log(`  Correct (AI):  ${aiCorrect.length} (${(aiCorrect.length/aiResults.length*100).toFixed(1)}%)`);
console.log(`  FN  (AI→H):    ${aiFalseNeg.length} (${(aiFalseNeg.length/aiResults.length*100).toFixed(1)}%)`);
console.log(`  Insufficient:  ${aiResults.filter(r=>r.classification==="insufficient").length}`);

// 2. Score distribution of misclassified
console.log(`\n--- FALSE POSITIVE (Human→AI) SCORE DISTRIBUTION ---`);
const fpRanges = [[15,25,"[15-25)"],[25,35,"[25-35)"],[35,45,"[35-45)"],[45,55,"[45-55)"],[55,100,"[55+]"]];
for (const [min,max,label] of fpRanges) {
  const count = humanFalsePos.filter(r => r.score >= min! && r.score < max!).length;
  console.log(`  ${label}  ${count}`);
}

console.log(`\n--- FALSE NEGATIVE (AI→Human) SCORE DISTRIBUTION ---`);
for (const [min,max,label] of fpRanges) {
  const count = aiFalseNeg.filter(r => r.score >= min! && r.score < max!).length;
  console.log(`  ${label}  ${count}`);
}

// 3. Module-level analysis for misclassified humans (FP)
console.log(`\n--- FALSE POSITIVE (Human→AI) MODULE PROFILES ---`);
if (humanFalsePos.length > 0) {
  const avg = (arr: number[], key: keyof FullResult) => arr.reduce((s,r) => s + (r[key] as number), 0) / arr.length;
  console.log(`  n=${humanFalsePos.length}`);
  console.log(`  avg score:          ${avg(humanFalsePos, 'score').toFixed(1)}`);
  console.log(`  avg forensics:      ${avg(humanFalsePos, 'forensics').toFixed(1)}`);
  console.log(`  avg perfection:     ${avg(humanFalsePos, 'perfection').toFixed(1)}`);
  console.log(`  avg voice:          ${avg(humanFalsePos, 'voice').toFixed(1)}`);
  console.log(`  avg burstiness:     ${avg(humanFalsePos, 'burstiness').toFixed(1)}`);
  console.log(`  avg vocabulary:     ${avg(humanFalsePos, 'vocabulary').toFixed(1)}`);
  console.log(`  avg transition:     ${avg(humanFalsePos, 'transition').toFixed(1)}`);
  console.log(`  avg structure:      ${avg(humanFalsePos, 'structure').toFixed(1)}`);
  console.log(`  avg style:          ${avg(humanFalsePos, 'style').toFixed(1)}`);
  console.log(`  avg personal:       ${avg(humanFalsePos, 'personal').toFixed(1)}`);
  console.log(`  avg depth:          ${avg(humanFalsePos, 'depth').toFixed(1)}`);
  console.log(`  avg perplexity:     ${avg(humanFalsePos, 'perplexity').toFixed(1)}`);
  console.log(`  avg paraphrase:     ${avg(humanFalsePos, 'paraphrase').toFixed(1)}`);
  console.log(`  avg semanticRep:    ${avg(humanFalsePos, 'semanticRep').toFixed(1)}`);
  console.log(`  avg passiveVoice:   ${avg(humanFalsePos, 'passiveVoice').toFixed(1)}`);
  console.log(`  avg aiPhraseDensity:${avg(humanFalsePos, 'aiPhraseDensity').toFixed(1)}`);
  console.log(`  avg humanNuance:    ${avg(humanFalsePos, 'humanNuance').toFixed(1)}`);
  console.log(`  avg sentenceRhythm: ${avg(humanFalsePos, 'sentenceRhythm').toFixed(1)}`);
  console.log(`  avg structRandom:   ${avg(humanFalsePos, 'structureRandomness').toFixed(1)}`);
  console.log(`  avg personalMarker: ${avg(humanFalsePos, 'personalMarker').toFixed(1)}`);
  console.log(`  avg humanizProb:    ${avg(humanFalsePos, 'humanizationProb').toFixed(1)}`);
}

// Compare with correctly classified humans
console.log(`\n--- CORRECTLY CLASSIFIED HUMANS MODULE PROFILES ---`);
{
  const avg = (arr: number[], key: keyof FullResult) => arr.reduce((s,r) => s + (r[key] as number), 0) / arr.length;
  console.log(`  n=${humanCorrect.length}`);
  console.log(`  avg score:          ${avg(humanCorrect, 'score').toFixed(1)}`);
  console.log(`  avg forensics:      ${avg(humanCorrect, 'forensics').toFixed(1)}`);
  console.log(`  avg perfection:     ${avg(humanCorrect, 'perfection').toFixed(1)}`);
  console.log(`  avg voice:          ${avg(humanCorrect, 'voice').toFixed(1)}`);
  console.log(`  avg burstiness:     ${avg(humanCorrect, 'burstiness').toFixed(1)}`);
  console.log(`  avg vocabulary:     ${avg(humanCorrect, 'vocabulary').toFixed(1)}`);
  console.log(`  avg transition:     ${avg(humanCorrect, 'transition').toFixed(1)}`);
  console.log(`  avg structure:      ${avg(humanCorrect, 'structure').toFixed(1)}`);
  console.log(`  avg style:          ${avg(humanCorrect, 'style').toFixed(1)}`);
  console.log(`  avg personal:       ${avg(humanCorrect, 'personal').toFixed(1)}`);
  console.log(`  avg depth:          ${avg(humanCorrect, 'depth').toFixed(1)}`);
  console.log(`  avg perplexity:     ${avg(humanCorrect, 'perplexity').toFixed(1)}`);
  console.log(`  avg paraphrase:     ${avg(humanCorrect, 'paraphrase').toFixed(1)}`);
  console.log(`  avg semanticRep:    ${avg(humanCorrect, 'semanticRep').toFixed(1)}`);
  console.log(`  avg passiveVoice:   ${avg(humanCorrect, 'passiveVoice').toFixed(1)}`);
  console.log(`  avg aiPhraseDensity:${avg(humanCorrect, 'aiPhraseDensity').toFixed(1)}`);
  console.log(`  avg humanNuance:    ${avg(humanCorrect, 'humanNuance').toFixed(1)}`);
  console.log(`  avg sentenceRhythm: ${avg(humanCorrect, 'sentenceRhythm').toFixed(1)}`);
  console.log(`  avg structRandom:   ${avg(humanCorrect, 'structureRandomness').toFixed(1)}`);
  console.log(`  avg personalMarker: ${avg(humanCorrect, 'personalMarker').toFixed(1)}`);
  console.log(`  avg humanizProb:    ${avg(humanCorrect, 'humanizationProb').toFixed(1)}`);
}

// 4. Module-level analysis for misclassified AIs (FN)
console.log(`\n--- FALSE NEGATIVE (AI→Human) MODULE PROFILES ---`);
if (aiFalseNeg.length > 0) {
  const avg = (arr: number[], key: keyof FullResult) => arr.reduce((s,r) => s + (r[key] as number), 0) / arr.length;
  console.log(`  n=${aiFalseNeg.length}`);
  console.log(`  avg score:          ${avg(aiFalseNeg, 'score').toFixed(1)}`);
  console.log(`  avg forensics:      ${avg(aiFalseNeg, 'forensics').toFixed(1)}`);
  console.log(`  avg perfection:     ${avg(aiFalseNeg, 'perfection').toFixed(1)}`);
  console.log(`  avg voice:          ${avg(aiFalseNeg, 'voice').toFixed(1)}`);
  console.log(`  avg burstiness:     ${avg(aiFalseNeg, 'burstiness').toFixed(1)}`);
  console.log(`  avg vocabulary:     ${avg(aiFalseNeg, 'vocabulary').toFixed(1)}`);
  console.log(`  avg transition:     ${avg(aiFalseNeg, 'transition').toFixed(1)}`);
  console.log(`  avg structure:      ${avg(aiFalseNeg, 'structure').toFixed(1)}`);
  console.log(`  avg style:          ${avg(aiFalseNeg, 'style').toFixed(1)}`);
  console.log(`  avg personal:       ${avg(aiFalseNeg, 'personal').toFixed(1)}`);
  console.log(`  avg depth:          ${avg(aiFalseNeg, 'depth').toFixed(1)}`);
  console.log(`  avg perplexity:     ${avg(aiFalseNeg, 'perplexity').toFixed(1)}`);
  console.log(`  avg paraphrase:     ${avg(aiFalseNeg, 'paraphrase').toFixed(1)}`);
  console.log(`  avg semanticRep:    ${avg(aiFalseNeg, 'semanticRep').toFixed(1)}`);
  console.log(`  avg passiveVoice:   ${avg(aiFalseNeg, 'passiveVoice').toFixed(1)}`);
  console.log(`  avg aiPhraseDensity:${avg(aiFalseNeg, 'aiPhraseDensity').toFixed(1)}`);
  console.log(`  avg humanNuance:    ${avg(aiFalseNeg, 'humanNuance').toFixed(1)}`);
  console.log(`  avg sentenceRhythm: ${avg(aiFalseNeg, 'sentenceRhythm').toFixed(1)}`);
  console.log(`  avg structRandom:   ${avg(aiFalseNeg, 'structureRandomness').toFixed(1)}`);
  console.log(`  avg personalMarker: ${avg(aiFalseNeg, 'personalMarker').toFixed(1)}`);
  console.log(`  avg humanizProb:    ${avg(aiFalseNeg, 'humanizationProb').toFixed(1)}`);
}

// 5. Analyze which rules triggered for FP humans
console.log(`\n--- FALSE POSITIVE TRIGGER ANALYSIS ---`);
if (humanFalsePos.length > 0) {
  const triggered: Record<string, number> = {};
  for (const r of humanFalsePos) {
    // Check which AI rules would match
    if (r.score > 50 && r.humanizationProb < 40) triggered["ai_brute"] = (triggered["ai_brute"]||0)+1;
    if (r.score > 25 && r.aiPhraseDensity > 8 && r.perfection > 85) triggered["ai_phrases"] = (triggered["ai_phrases"]||0)+1;
    if (r.score > 35 && r.forensics > 65 && r.perfection > 85 && r.voice > 5) triggered["ai_forensics"] = (triggered["ai_forensics"]||0)+1;
    if (r.perfection > 95 && r.voice > 10 && r.score > 20) triggered["ai_perfection_voice"] = (triggered["ai_perfection_voice"]||0)+1;
    if (r.humanizationProb > 50 && r.score > 25 && r.score < 75) triggered["ai_humanized"] = (triggered["ai_humanized"]||0)+1;
    if (r.score > 25 && r.aiPhraseDensity > 15) triggered["ai_paraphrased"] = (triggered["ai_paraphrased"]||0)+1;
    if (r.score < 45 && r.humanizationProb > 55) triggered["ai_humanized_alt"] = (triggered["ai_humanized_alt"]||0)+1;
    if (r.aiPhraseDensity > 0 && r.perfection > 95 && r.voice < 5 && r.personalMarker < 5) triggered["ai_composite_phrases"] = (triggered["ai_composite_phrases"]||0)+1;
  }
  for (const [rule, count] of Object.entries(triggered).sort((a,b) => b[1]-a[1])) {
    console.log(`  ${rule.padEnd(25)} ${count}/${humanFalsePos.length}`);
  }
}

// 6. Score overlap analysis
console.log(`\n--- SCORE OVERLAP ZONE [15-50] ---`);
const overlapHuman = humanResults.filter(r => r.score >= 15 && r.score <= 50);
const overlapAI = aiResults.filter(r => r.score >= 15 && r.score <= 50);
console.log(`  Humans in [15-50]: ${overlapHuman.length} (${(overlapHuman.length/humanResults.length*100).toFixed(1)}%)`);
console.log(`  AIs in [15-50]:    ${overlapAI.length} (${(overlapAI.length/aiResults.length*100).toFixed(1)}%)`);

// Break into sub-zones
for (const [lo,hi,label] of [[15,25,"[15-25)"],[25,35,"[25-35)"],[35,45,"[35-45)"],[45,51,"[45-51)"]] as [number,number,string][]) {
  const h = humanResults.filter(r => r.score >= lo && r.score < hi);
  const a = aiResults.filter(r => r.score >= lo && r.score < hi);
  console.log(`  ${label}  H=${h.length} A=${a.length}  ratio=${a.length > 0 ? (h.length/a.length).toFixed(2) : 'inf'}`);
}

console.log(`\n=== Complete ===\n`);