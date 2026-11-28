/**
 * Observatory Benchmark Runner — S-006 to S-010
 *
 * Runs the inter-LLM benchmarks from the Observatory benchmark framework.
 * Falls back to legacy datasets if V3 corpora are not available.
 *
 * Usage: npx tsx scripts/benchmark-observatory.ts
 */

import {
  BENCHMARK_CONFIGS,
  runBenchmark,
  type BenchmarkConfig,
  type BenchmarkResult,
  type AnalysisOutput,
} from '../src/lib/observatory/benchmarkFramework';
import type { CorpusEntry } from '../src/lib/extendedCorpus';
import { EXTENDED_CORPUS, getCorpusBySource } from '../src/lib/extendedCorpus';
import { analyzeText } from '../src/lib/textAnalysis';
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';

// ---------------------------------------------------------------------------
// Output types
// ---------------------------------------------------------------------------

interface BenchmarkRunOutput {
  timestamp: string;
  runs: Array<{
    benchmarkId: string;
    name: string;
    f1: number;
    precision: number;
    recall: number;
    accuracy: number;
    samples: number;
    passed: boolean;
    threshold: number;
  }>;
  summary: {
    totalBenchmarks: number;
    passed: number;
    failed: number;
    skipped: number;
    averageF1: number;
  };
}

// ---------------------------------------------------------------------------
// Analysis wrapper: AIAnalysisResult → AnalysisOutput
// ---------------------------------------------------------------------------

function toAnalysisOutput(text: string): AnalysisOutput {
  const result = analyzeText(text);
  return {
    score: result.score,
    classification: result.classification,
    forensicsScore: result.forensicsScore ?? 0,
    perfectionScore: result.perfectionScore,
    voiceScore: result.voiceScore,
    depthScore: result.depthScore,
    vocabularyScore: result.vocabularyScore,
  };
}

// ---------------------------------------------------------------------------
// V3 corpus loader (for future use)
// ---------------------------------------------------------------------------

interface V3CorpusFile {
  manifest: {
    id: string;
    name: string;
    version: string;
    type: string;
    source: string;
    language: string;
    createdAt: string;
    checksum: string;
    stats: Record<string, unknown>;
  };
  entries: Array<{
    id: string;
    corpusId: string;
    source: 'human' | 'ai' | 'humanized';
    domain: string;
    language: string;
    llmModel?: string;
    humanizer?: string;
    text: string;
    metadata: Record<string, unknown>;
  }>;
}

function loadV3Corpus(path: string): V3CorpusFile | null {
  if (!existsSync(path)) return null;
  try {
    const raw = JSON.parse(readFileSync(path, 'utf-8'));
    if (raw.manifest && raw.entries) return raw as V3CorpusFile;
    return null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Legacy dataset loader
// ---------------------------------------------------------------------------

interface LegacySample {
  text: string;
  label: string;
  source?: string;
  model?: string;
}

function loadLegacyDatasets(dir: string, minLen = 150): LegacySample[] {
  if (!existsSync(dir)) return [];
  const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
  const seen = new Set<string>();
  const samples: LegacySample[] = [];

  for (const file of files) {
    const raw = JSON.parse(readFileSync(join(dir, file), 'utf-8'));
    const items: LegacySample[] = Array.isArray(raw) ? raw : [raw];
    for (const s of items) {
      if (!s.text || !s.label || s.text.length < minLen) continue;
      const key = s.text.slice(0, 120) + '|' + s.label;
      if (seen.has(key)) continue;
      seen.add(key);
      samples.push(s);
    }
  }

  return samples;
}

// ---------------------------------------------------------------------------
// Convert legacy samples → CorpusEntry (for benchmarkFramework.runBenchmark)
// ---------------------------------------------------------------------------

function legacyToCorpusEntry(s: LegacySample, index: number): CorpusEntry {
  const isAI = s.label.toLowerCase() !== 'human';
  return {
    id: `legacy-${index}`,
    source: isAI ? (s.model || s.source || 'ai') : 'human',
    label: isAI ? `IA — Legacy dataset` : 'Humain — Legacy dataset',
    text: s.text,
    language: 'fr',
  };
}

// ---------------------------------------------------------------------------
// Model-to-source mapping for extended corpus
// ---------------------------------------------------------------------------

const MODEL_SOURCE_MAP: Record<string, string[]> = {
  'gpt-5': ['gpt-4', 'gpt-5'],
  'claude': ['claude'],
  'gemini': ['gemini'],
  'mistral': ['mistral', 'mixtral'],
  'humanized': ['human'], // humanized uses human samples as baseline + AI samples
};

/**
 * Get corpus entries for a benchmark config.
 *
 * Strategy:
 * 1. If V3 corpus exists for the config.corpusId, use it.
 * 2. If extended corpus has entries matching targetModel, use those + human entries.
 * 3. Otherwise fall back to full legacy dataset.
 */
function getEntriesForBenchmark(
  config: BenchmarkConfig,
  v3Corpora: Record<string, V3CorpusFile>,
  legacySamples: LegacySample[],
): CorpusEntry[] {
  // --- Try V3 corpus ---
  const v3Data = v3Corpora[config.corpusId];
  if (v3Data) {
    const entries: CorpusEntry[] = [];
    for (const entry of v3Data.entries) {
      // Filter by target model for S-006-S-009
      if (config.targetModel !== 'humanized') {
        if (entry.source === 'human') {
          entries.push({
            id: entry.id,
            source: 'human',
            label: `Humain — ${entry.domain}`,
            text: entry.text,
            language: entry.language,
          });
        } else if (entry.llmModel === config.targetModel) {
          entries.push({
            id: entry.id,
            source: entry.llmModel || entry.source,
            label: `${entry.llmModel || 'IA'} — ${entry.domain}`,
            text: entry.text,
            language: entry.language,
          });
        }
      } else {
        // S-010: humanized AI text — use humanized entries + human baseline
        if (entry.source === 'humanized' || entry.source === 'human') {
          entries.push({
            id: entry.id,
            source: entry.source,
            label: `${entry.source} — ${entry.domain}`,
            text: entry.text,
            language: entry.language,
          });
        }
      }
    }
    if (entries.length > 0) return entries;
  }

  // --- Try extended corpus (model-specific) ---
  const sourceKeys = MODEL_SOURCE_MAP[config.targetModel];
  if (sourceKeys) {
    const modelEntries: CorpusEntry[] = [];
    const humanEntries = getCorpusBySource('human');

    for (const src of sourceKeys) {
      if (src === 'human') continue; // handled separately
      const srcEntries = getCorpusBySource(src);
      modelEntries.push(...srcEntries);
    }

    if (modelEntries.length > 0) {
      // Combine model entries + human entries as negative class
      return [...modelEntries, ...humanEntries];
    }
  }

  // --- Fallback: legacy datasets ---
  const aiLegacy = legacySamples.filter(
    (s) => s.label.toLowerCase() === 'ai',
  );
  const humanLegacy = legacySamples.filter(
    (s) => s.label.toLowerCase() === 'human',
  );

  const entries: CorpusEntry[] = [
    ...aiLegacy.map((s, i) => legacyToCorpusEntry(s, i)),
    ...humanLegacy.map((s, i) =>
      legacyToCorpusEntry(s, aiLegacy.length + i),
    ),
  ];

  return entries;
}

// ---------------------------------------------------------------------------
// Report printer
// ---------------------------------------------------------------------------

function printBenchmarkResult(result: BenchmarkResult, config: BenchmarkConfig) {
  const separator = '═'.repeat(65);
  console.log(`\n${separator}`);
  console.log(`  ${config.id}: ${config.name}`);
  console.log(separator);

  const totalEvaluated =
    result.truePositive +
    result.trueNegative +
    result.falsePositive +
    result.falseNegative;
  const accuracy =
    totalEvaluated > 0
      ? ((result.truePositive + result.trueNegative) / totalEvaluated) * 100
      : 0;

  console.log(
    `  Samples: ${result.totalSamples} | Seuil F1: ${(config.threshold * 100).toFixed(0)}%`,
  );
  console.log(
    `  Précision: ${(result.precision * 100).toFixed(1)}% | ` +
      `Rappel: ${(result.recall * 100).toFixed(1)}% | ` +
      `F1: ${(result.f1 * 100).toFixed(1)}%`,
  );
  console.log(
    `  Accuracy: ${accuracy.toFixed(1)}% | ` +
      `Indéterminés: ${(result.indeterminateRate * 100).toFixed(1)}% | ` +
      `Faux positifs: ${(result.falsePositiveRate * 100).toFixed(1)}%`,
  );
  console.log(
    `  TP: ${result.truePositive} | TN: ${result.trueNegative} | ` +
      `FP: ${result.falsePositive} | FN: ${result.falseNegative}`,
  );
  console.log(
    `  Status: ${result.passed ? '✅ PASS' : '❌ FAIL'}`,
  );

  // Per-domain breakdown
  const domains = Object.keys(result.perDomainResults);
  if (domains.length > 1) {
    console.log(`\n  Per-domain breakdown:`);
    for (const domain of domains) {
      const d = result.perDomainResults[domain];
      console.log(
        `    ${domain}: P=${(d.precision * 100).toFixed(1)}% ` +
          `R=${(d.recall * 100).toFixed(1)}% ` +
          `F1=${(d.f1 * 100).toFixed(1)}%`,
      );
    }
  }
}

function printSummary(runs: BenchmarkRunOutput['runs'], skipped: number) {
  const separator = '═'.repeat(65);
  console.log(`\n${separator}`);
  console.log('  RÉSUMÉ DES BENCHMARKS — S-006 à S-010');
  console.log(separator);

  const tableHeader =
    '  ID      Nom                    F1      Préc.   Rapp.   Échant. Status';
  console.log(tableHeader);
  console.log('  ' + '─'.repeat(60));

  for (const run of runs) {
    const id = run.benchmarkId.padEnd(8);
    const name = run.name.length > 22 ? run.name.slice(0, 22) : run.name.padEnd(22);
    const f1 = (run.f1 * 100).toFixed(1).padStart(6) + '%';
    const prec = (run.precision * 100).toFixed(1).padStart(6) + '%';
    const rec = (run.recall * 100).toFixed(1).padStart(6) + '%';
    const samples = String(run.samples).padStart(7);
    const status = run.passed ? '✅ PASS' : '❌ FAIL';
    console.log(`  ${id} ${name} ${f1} ${prec} ${rec} ${samples} ${status}`);
  }

  if (skipped > 0) {
    console.log(`  ${'Sautés'.padEnd(8)} ${String(skipped).padEnd(22)} ${'—'.padStart(6)} ${'—'.padStart(6)} ${'—'.padStart(6)} ${'—'.padStart(7)} ⏭️ SKIP`);
  }

  const passed = runs.filter((r) => r.passed).length;
  const failed = runs.filter((r) => !r.passed).length;
  const avgF1 =
    runs.length > 0
      ? runs.reduce((sum, r) => sum + r.f1, 0) / runs.length
      : 0;

  console.log('  ' + '─'.repeat(60));
  console.log(
    `  Total: ${runs.length + skipped} | ` +
      `Passés: ${passed} | ` +
      `Échoués: ${failed} | ` +
      `Sautés: ${skipped} | ` +
      `F1 moyen: ${(avgF1 * 100).toFixed(1)}%`,
  );
  console.log(separator);
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function main() {
  console.log('═'.repeat(65));
  console.log('  OBSERVATORY BENCHMARK RUNNER — S-006 to S-010');
  console.log('  ' + new Date().toISOString());
  console.log('═'.repeat(65));

  // --- Step 1: Try to load V3 corpora ---
  console.log('\n  📂 Chargement des corpus V3...');
  const v3Corpora: Record<string, V3CorpusFile> = {};

  const s004Path = 'datasets/v3/S-004.json';
  const s005Path = 'datasets/v3/S-005.json';

  const s004 = loadV3Corpus(s004Path);
  const s005 = loadV3Corpus(s005Path);

  if (s004) {
    v3Corpora['S-004'] = s004;
    console.log(`    ✅ S-004 chargé (${s004.entries.length} échantillons)`);
  } else {
    console.log(`    ⏭️  S-004 non trouvé — fallback legacy`);
  }

  if (s005) {
    v3Corpora['S-005'] = s005;
    console.log(`    ✅ S-005 chargé (${s005.entries.length} échantillons)`);
  } else {
    console.log(`    ⏭️  S-005 non trouvé — fallback legacy`);
  }

  const useV3 = Object.keys(v3Corpora).length > 0;

  // --- Step 2: Load legacy datasets ---
  console.log('\n  📂 Chargement des datasets legacy...');
  const legacySamples = loadLegacyDatasets('public/datasets');
  const legacyAI = legacySamples.filter((s) => s.label.toLowerCase() === 'ai');
  const legacyHuman = legacySamples.filter((s) => s.label.toLowerCase() === 'human');
  console.log(`    Fichiers: ${legacySamples.length > 0 ? '✅' : '⚠️ vide'} | ` +
    `IA: ${legacyAI.length} | Humain: ${legacyHuman.length}`);

  // Also count extended corpus entries
  const extendedSources = [...new Set(EXTENDED_CORPUS.map((e) => e.source))];
  console.log(`    Corpus étendu: ${EXTENDED_CORPUS.length} échantillons (${extendedSources.join(', ')})`);

  // --- Step 3: Check we have data ---
  if (legacySamples.length === 0 && EXTENDED_CORPUS.length === 0 && !useV3) {
    console.log('\n  ⚠️  Aucune donnée disponible (ni V3, ni legacy, ni corpus étendu).');
    console.log('  Génération de résultats vides.\n');

    const emptyOutput: BenchmarkRunOutput = {
      timestamp: new Date().toISOString(),
      runs: [],
      summary: {
        totalBenchmarks: BENCHMARK_CONFIGS.length,
        passed: 0,
        failed: 0,
        skipped: BENCHMARK_CONFIGS.length,
        averageF1: 0,
      },
    };

    writeFileSync(
      'public/benchmark-results.json',
      JSON.stringify(emptyOutput, null, 2),
      'utf-8',
    );
    console.log('  💾 Résultats écrits dans public/benchmark-results.json');
    process.exit(0);
  }

  // --- Step 4: Run benchmarks ---
  console.log('\n  🚀 Exécution des benchmarks...');
  const outputRuns: BenchmarkRunOutput['runs'] = [];
  let skipped = 0;
  let minF1 = 1;

  for (const config of BENCHMARK_CONFIGS) {
    const entries = getEntriesForBenchmark(config, v3Corpora, legacySamples);

    if (entries.length === 0) {
      console.log(`\n  ⏭️  ${config.id}: ${config.name} — Aucun échantillon, saut`);
      skipped++;
      continue;
    }

    console.log(`\n  ▶️  ${config.id}: ${config.name} (${entries.length} échantillons)...`);

    const result = runBenchmark(entries, config, toAnalysisOutput);

    const totalEvaluated =
      result.truePositive +
      result.trueNegative +
      result.falsePositive +
      result.falseNegative;
    const accuracy =
      totalEvaluated > 0
        ? (result.truePositive + result.trueNegative) / totalEvaluated
        : 0;

    const runOutput = {
      benchmarkId: config.id,
      name: config.name,
      f1: result.f1,
      precision: result.precision,
      recall: result.recall,
      accuracy,
      samples: result.totalSamples,
      passed: result.passed,
      threshold: config.threshold,
    };

    outputRuns.push(runOutput);

    if (result.f1 < minF1) minF1 = result.f1;

    printBenchmarkResult(result, config);
  }

  // --- Step 5: Print summary ---
  const avgF1 =
    outputRuns.length > 0
      ? outputRuns.reduce((sum, r) => sum + r.f1, 0) / outputRuns.length
      : 0;

  printSummary(outputRuns, skipped);

  // --- Step 6: Write output file ---
  const output: BenchmarkRunOutput = {
    timestamp: new Date().toISOString(),
    runs: outputRuns,
    summary: {
      totalBenchmarks: BENCHMARK_CONFIGS.length,
      passed: outputRuns.filter((r) => r.passed).length,
      failed: outputRuns.filter((r) => !r.passed).length,
      skipped,
      averageF1: avgF1,
    },
  };

  writeFileSync(
    'public/benchmark-results.json',
    JSON.stringify(output, null, 2),
    'utf-8',
  );
  console.log(`\n  💾 Résultats écrits dans public/benchmark-results.json`);

  // --- Safety gate ---
  if (minF1 < 0.5) {
    console.log(`\n  🚨 F1 minimum (${(minF1 * 100).toFixed(1)}%) < 50% — sortie avec code d'erreur`);
    process.exit(1);
  }

  console.log('\n  ✅ Terminé avec succès.\n');
}

main();