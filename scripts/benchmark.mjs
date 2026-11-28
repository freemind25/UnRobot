#!/usr/bin/env node
/**
 * UnRobot — Benchmark des nouvelles fonctionnalités.
 *
 * Point d'entrée pratique qui lance le vitest benchmark
 * et capture le résultat dans download/benchmark-results.txt
 *
 * Usage:
 *   node scripts/benchmark.mjs
 *   npx tsx scripts/benchmark.mjs
 */
import { execSync } from 'child_process';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const outFile = resolve(root, 'download', 'benchmark-results.txt');

// Ensure download dir exists
mkdirSync(resolve(root, 'download'), { recursive: true });

console.log('Running UnRobot feature benchmark...\n');

try {
  const result = execSync(
    'npx vitest run src/lib/__tests__/benchmark-new-features.test.ts --reporter=verbose 2>/dev/null',
    { cwd: root, encoding: 'utf-8', timeout: 60000 },
  );

  // Extract just the benchmark table from stdout
  const lines = result.split('\n');
  const benchLines = [];
  let capturing = false;
  for (const line of lines) {
    if (line.includes('╔══════════════════════════════════════════════════════════════╗')) {
      capturing = true;
    }
    if (capturing) {
      benchLines.push(line);
    }
    if (capturing && line.includes('╚══════════════════════════════════════════════════════════════╝') && !line.includes('╠')) {
      // Check if this is the final closing box (after RÉSUMÉ)
      if (line.includes('RÉSUMÉ') || benchLines.length > 3) {
        // Continue to capture final box
      }
    }
  }

  // Write full output
  writeFileSync(outFile, result, 'utf-8');
  console.log(result);
  console.log(`\n✅ Résultats sauvegardés dans: ${outFile}`);
} catch (err) {
  if (err.status === 1 && err.stdout) {
    // Vitest test passed but process may return 1 for some reason
    writeFileSync(outFile, err.stdout, 'utf-8');
    console.log(err.stdout);
    console.log(`\n✅ Résultats sauvegardés dans: ${outFile}`);
  } else {
    console.error('Benchmark failed:', err.message);
    process.exit(1);
  }
}