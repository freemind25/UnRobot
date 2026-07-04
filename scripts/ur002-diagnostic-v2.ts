/**
 * UR-002 Diagnostic — Distribution des classifications sur les corpus.
 * Mesure la zone indéterminée actuelle et identifie les textes frontières.
 */
import { analyzeText } from '../src/lib/textAnalysis';
import * as fs from 'fs';
import * as path from 'path';

const DATASETS_DIR = path.resolve('public/datasets');
const files = fs.readdirSync(DATASETS_DIR).filter(f => f.endsWith('.json'));

interface DatasetEntry {
  text?: string;
  content?: string;
  label?: string;
  source?: string;
  type?: string;
  expected?: string;
  id?: string;
}

const distributions: Record<string, number> = { human: 0, ai: 0, indeterminate: 0, insufficient: 0 };
const frontierTexts: Array<{ file: string; id: string; label: string; score: number; classification: string }> = [];
const moduleScores: Record<string, { sum: number; count: number; min: number; max: number }> = {};

const MODULE_IDS = [
  'burstinessScore', 'transitionScore', 'perfectionScore', 'voiceScore',
  'perplexityScore', 'vocabularyScore', 'depthScore', 'structureScore',
  'semanticRepetitionScore', 'personalizationScore', 'paraphraseScore', 'styleScore',
  'paragraphBalanceScore', 'entropyScore', 'compressionRatioScore', 'zipfScore',
  'passiveVoiceScore', 'forensicsScore',
];

for (const m of MODULE_IDS) moduleScores[m] = { sum: 0, count: 0, min: 100, max: 0 };

let totalAnalyzed = 0;

for (const file of files) {
  const raw = JSON.parse(fs.readFileSync(path.join(DATASETS_DIR, file), 'utf-8'));
  const entries: DatasetEntry[] = Array.isArray(raw) ? raw : (raw.samples ?? [raw]);

  for (const entry of entries) {
    const text = entry.text ?? entry.content ?? '';
    if (text.length < 200) continue; // Skip short texts

    const result = analyzeText(text);
    distributions[result.classification]++;
    totalAnalyzed++;

    // Track module score averages
    for (const m of MODULE_IDS) {
      const v = (result as Record<string, number>)[m] ?? 0;
      moduleScores[m].sum += v;
      moduleScores[m].count++;
      if (v < moduleScores[m].min) moduleScores[m].min = v;
      if (v > moduleScores[m].max) moduleScores[m].max = v;
    }

    // Track frontier texts (score 5-40 = indeterminate zone)
    if (result.score > 3 && result.score < 45) {
      frontierTexts.push({
        file,
        id: entry.id ?? 'unknown',
        label: entry.label ?? entry.type ?? 'unknown',
        score: result.score,
        classification: result.classification,
      });
    }
  }
}

// ── Report ──
console.log('═'.repeat(70));
console.log('  UR-002 DIAGNOSTIC — Classification Distribution');
console.log('═'.repeat(70));
console.log(`  Total textes analysés : ${totalAnalyzed}`);
console.log();

const total = totalAnalyzed || 1;
for (const [cls, count] of Object.entries(distributions)) {
  const pct = ((count / total) * 100).toFixed(1);
  const bar = '█'.repeat(Math.round(count / total * 40));
  console.log(`  ${cls.padEnd(15)} : ${String(count).padStart(4)} (${pct}%) ${bar}`);
}

console.log();
console.log('─'.repeat(70));
console.log('  Module Score Averages (all texts):');
console.log('─'.repeat(70));
for (const m of MODULE_IDS) {
  const s = moduleScores[m];
  const avg = s.count ? (s.sum / s.count).toFixed(1) : 'N/A';
  console.log(`  ${m.padEnd(30)} avg=${String(avg).padStart(6)}  min=${String(s.min).padStart(5)}  max=${String(s.max).padStart(5)}  n=${s.count}`);
}

console.log();
console.log('─'.repeat(70));
console.log(`  Frontier texts (score 3-45): ${frontierTexts.length}`);
console.log('─'.repeat(70));
// Show distribution of frontier scores
const scoreBuckets = new Array(9).fill(0); // [0-5), [5-10), [10-15), ..., [40-45)
for (const ft of frontierTexts) {
  const bucket = Math.min(8, Math.floor(ft.score / 5));
  scoreBuckets[bucket]++;
}
for (let i = 0; i < 9; i++) {
  const range = `[${i * 5}-${(i + 1) * 5})`;
  const bar = '█'.repeat(Math.round(scoreBuckets[i] / (frontierTexts.length || 1) * 30));
  console.log(`  ${range.padEnd(10)} : ${String(scoreBuckets[i]).padStart(4)} ${bar}`);
}

// Show some indeterminate examples
const indeterminateFrontier = frontierTexts.filter(ft => ft.classification === 'indeterminate');
console.log();
console.log(`  Indeterminate texts in frontier: ${indeterminateFrontier.length}`);
if (indeterminateFrontier.length > 0) {
  console.log('  Top 10 by score:');
  const sorted = [...indeterminateFrontier].sort((a, b) => b.score - a.score).slice(0, 10);
  for (const ft of sorted) {
    console.log(`    score=${String(ft.score).padStart(5)}  file=${ft.file.substring(0, 30).padEnd(32)}  label=${ft.label}`);
  }
}