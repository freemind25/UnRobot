/**
 * Calibration Runner — Runs the calibration pipeline on available data.
 *
 * Usage: npx tsx scripts/calibration-runner.ts
 */
import { analyzeText } from '../src/lib/textAnalysis';
import { readFileSync, readdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { runCalibration, type CalibrationSample } from '../src/lib/observatory/calibrationEngine';

// Load legacy datasets
const datasetsDir = 'public/datasets';
const files = readdirSync(datasetsDir).filter(f => f.endsWith('.json')).sort();

const samples: CalibrationSample[] = [];
const seen = new Set<string>();

for (const file of files) {
  const raw = JSON.parse(readFileSync(join(datasetsDir, file), 'utf-8'));
  const items: Array<{ text: string; label: string }> = Array.isArray(raw) ? raw : [raw];

  for (const item of items) {
    if (!item.text || !item.label || item.text.length < 150) continue;
    const key = item.text.slice(0, 100);
    if (seen.has(key)) continue;
    seen.add(key);

    const result = analyzeText(item.text);
    const isAI = item.label.toLowerCase() === 'ai';

    samples.push({
      text: item.text,
      label: isAI ? 'ai' : 'human',
      metricScores: {
        burstiness: result.burstinessScore,
        vocabulary: result.vocabularyScore,
        transition: result.transitionScore,
        perfection: result.perfectionScore,
        voice: result.voiceScore,
        perplexity: result.perplexityScore,
        depth: result.depthScore,
        structure: result.structureScore,
        semanticRepetition: result.semanticRepetitionScore,
        personalization: result.personalizationScore,
        paraphrase: result.paraphraseScore,
        style: result.styleScore,
        forensics: result.forensicsScore,
        paragraphBalance: result.paragraphBalanceScore,
        entropy: result.entropyScore,
        compressionRatio: result.compressionRatioScore,
        zipf: result.zipfScore,
        passiveVoice: result.passiveVoiceScore,
      },
    });
  }
}

console.log(`Loaded ${samples.length} samples (${samples.filter(s => s.label === 'ai').length} AI, ${samples.filter(s => s.label === 'human').length} human)`);

const report = runCalibration(samples);

// Print summary
console.log('\n' + '═'.repeat(72));
console.log('  CALIBRATION REPORT');
console.log('═'.repeat(72));
console.log(`  Samples: ${report.sampleCount} (AI: ${report.aiSampleCount}, Human: ${report.humanSampleCount})`);
console.log(`  Metrics calibrated: ${report.metrics.length}`);
console.log('\n  Metric Separation Quality:');
for (const m of report.metrics) {
  const bar = '█'.repeat(Math.round(m.separationQuality * 20)) + '░'.repeat(20 - Math.round(m.separationQuality * 20));
  console.log(`  ${m.label.padEnd(30)} ${bar} ${m.separationQuality.toFixed(2)} (optimal threshold: ${m.optimalThreshold})`);
}
if (report.recommendations.length > 0) {
  console.log('\n  Recommendations:');
  for (const r of report.recommendations) console.log(`  ${r}`);
}

// Save report
writeFileSync('public/calibration-report.json', JSON.stringify(report, null, 2));
console.log(`\n  Report saved to public/calibration-report.json`);