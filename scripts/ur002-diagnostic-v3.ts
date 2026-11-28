/**
 * UR-002 Diagnostic V3 — Per-label classification accuracy.
 * Shows where humans and AIs are being misclassified or left indeterminate.
 */
import { analyzeText } from '../src/lib/textAnalysis';
import * as fs from 'fs';
import * as path from 'path';

const DATASETS_DIR = path.resolve('public/datasets');
const files = fs.readdirSync(DATASETS_DIR).filter(f => f.endsWith('.json'));

interface Entry {
  text?: string;
  content?: string;
  label?: string;
  type?: string;
  id?: string;
}

// Track per-label classification
const matrix: Record<string, Record<string, number>> = {
  human: { human: 0, ai: 0, indeterminate: 0, insufficient: 0 },
  ai: { human: 0, ai: 0, indeterminate: 0, insufficient: 0 },
  ai_humanized: { human: 0, ai: 0, indeterminate: 0, insufficient: 0 },
  ai_paraphrased: { human: 0, ai: 0, indeterminate: 0, insufficient: 0 },
};

// Score distributions per label
const scoreDist: Record<string, number[]> = { human: [], ai: [], ai_humanized: [], ai_paraphrased: [] };

// Module score averages per label
const MODULE_IDS = [
  'burstinessScore', 'transitionScore', 'perfectionScore', 'voiceScore',
  'perplexityScore', 'vocabularyScore', 'depthScore', 'structureScore',
  'semanticRepetitionScore', 'personalizationScore', 'paraphraseScore', 'styleScore',
  'forensicsScore',
];
const moduleByLabel: Record<string, Record<string, { sum: number; n: number }>> = {
  human: {}, ai: {}, ai_humanized: {}, ai_paraphrased: {},
};
for (const label of Object.keys(moduleByLabel))
  for (const m of MODULE_IDS) moduleByLabel[label][m] = { sum: 0, n: 0 };

for (const file of files) {
  const raw = JSON.parse(fs.readFileSync(path.join(DATASETS_DIR, file), 'utf-8'));
  const entries: Entry[] = Array.isArray(raw) ? raw : [raw];

  for (const entry of entries) {
    const text = entry.text ?? entry.content ?? '';
    if (text.length < 200) continue;

    const label = entry.label ?? entry.type ?? 'unknown';
    if (!matrix[label]) continue;

    const result = analyzeText(text);
    matrix[label][result.classification]++;
    scoreDist[label]?.push(result.score);

    for (const m of MODULE_IDS) {
      const v = (result as Record<string, number>)[m] ?? 0;
      moduleByLabel[label][m].sum += v;
      moduleByLabel[label][m].n++;
    }
  }
}

// Report
console.log('═'.repeat(70));
console.log('  UR-002 DIAGNOSTIC V3 — Confusion Matrix');
console.log('═'.repeat(70));
console.log();
console.log('  Expected \\ Predicted    human     ai   indet.  insuff.');
console.log('  '.repeat(60));
for (const [label, row] of Object.entries(matrix)) {
  if (label === 'unknown') continue;
  const vals = [row.human, row.ai, row.indeterminate, row.insufficient];
  const total = vals.reduce((a, b) => a + b, 0);
  console.log(`  ${label.padEnd(18)}  ${vals.map(v => String(v).padStart(6)).join('  ')}  (${total})`);
}

console.log();
console.log('─'.repeat(70));
console.log('  Score Distributions by Label:');
console.log('─'.repeat(70));
for (const [label, scores] of Object.entries(scoreDist)) {
  if (scores.length === 0) continue;
  scores.sort((a, b) => a - b);
  const avg = (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1);
  const med = scores[Math.floor(scores.length / 2)];
  const q25 = scores[Math.floor(scores.length * 0.25)];
  const q75 = scores[Math.floor(scores.length * 0.75)];
  const inIndet = scores.filter(s => s > 5 && s < 40).length;
  console.log(`  ${label.padEnd(18)} n=${String(scores.length).padStart(4)}  avg=${avg.padStart(5)}  med=${String(med).padStart(3)}  Q25=${String(q25).padStart(3)}  Q75=${String(q75).padStart(3)}  indet_zone=${inIndet} (${(inIndet/scores.length*100).toFixed(0)}%)`);
}

console.log();
console.log('─'.repeat(70));
console.log('  Key Module Score Deltas (AI avg - Human avg):');
console.log('─'.repeat(70));
for (const m of MODULE_IDS) {
  const aiAvg = moduleByLabel.ai[m].n ? moduleByLabel.ai[m].sum / moduleByLabel.ai[m].n : 0;
  const hAvg = moduleByLabel.human[m].n ? moduleByLabel.human[m].sum / moduleByLabel.human[m].n : 0;
  const delta = aiAvg - hAvg;
  const marker = Math.abs(delta) > 10 ? ' ◄◄' : Math.abs(delta) > 5 ? ' ◄' : '';
  console.log(`  ${m.padEnd(30)}  AI=${String(aiAvg.toFixed(1)).padStart(6)}  HU=${String(hAvg.toFixed(1)).padStart(6)}  Δ=${delta > 0 ? '+' : ''}${delta.toFixed(1)}${marker}`);
}