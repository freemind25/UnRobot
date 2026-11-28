/**
 * UR-009 Performance Benchmark
 * Tests analyzeText scaling: 1K → 10K → 50K → 100K words
 */

import { analyzeText } from '../src/lib/textAnalysis';
import { analysisCache } from '../src/lib/analysisCache';

// ── Generate filler text of ~N words ────────────────────────────────────────
function generateWords(n: number): string {
  const words = [
    'the', 'be', 'to', 'of', 'and', 'a', 'in', 'that', 'have', 'I',
    'it', 'for', 'not', 'on', 'with', 'he', 'as', 'you', 'do', 'at',
    'this', 'but', 'his', 'by', 'from', 'they', 'we', 'say', 'her', 'she',
    'or', 'an', 'will', 'my', 'one', 'all', 'would', 'there', 'their', 'what',
    'so', 'up', 'out', 'if', 'about', 'who', 'get', 'which', 'go', 'me',
    'when', 'make', 'can', 'like', 'time', 'no', 'just', 'him', 'know', 'take',
    'people', 'into', 'year', 'your', 'good', 'some', 'could', 'them', 'see',
    'other', 'than', 'then', 'now', 'look', 'only', 'come', 'its', 'over',
    'think', 'also', 'back', 'after', 'use', 'two', 'how', 'our', 'work',
    'first', 'well', 'way', 'even', 'new', 'want', 'because', 'any', 'these',
    'give', 'day', 'most', 'us', 'great', 'between', 'need', 'large', 'often',
    'system', 'process', 'data', 'model', 'result', 'important', 'different',
    'information', 'function', 'example', 'world', 'human', 'technology',
    'language', 'analysis', 'machine', 'learning', 'algorithm', 'structure',
  ];
  const result: string[] = [];
  for (let i = 0; i < n; i++) {
    result.push(words[i % words.length]);
    // Add sentence-ending punctuation periodically for realistic text
    if ((i + 1) % 15 === 0) {
      result[result.length - 1] += '.';
    } else if ((i + 1) % 8 === 0) {
      result[result.length - 1] += ',';
    }
  }
  // Capitalize first word after periods
  let capitalize = true;
  return result.map(w => {
    if (capitalize) {
      capitalize = false;
      return w.charAt(0).toUpperCase() + w.slice(1);
    }
    if (w.endsWith('.')) capitalize = true;
    return w;
  }).join(' ');
}

// ── Table formatting helpers ────────────────────────────────────────────────
function padRight(s: string, n: number): string {
  return s.length >= n ? s.slice(0, n) : s + ' '.repeat(n - s.length);
}

function padLeft(s: string, n: number): string {
  return s.length >= n ? s.slice(0, n) : ' '.repeat(n - s.length) + s;
}

// ── Main benchmark ──────────────────────────────────────────────────────────
const SIZES = [1_000, 10_000, 50_000, 100_000] as const;

console.log('╔══════════════════════════════════════════════════════════════════════════╗');
console.log('║  UR-009  Performance Benchmark — analyzeText Scaling                     ║');
console.log('╚══════════════════════════════════════════════════════════════════════════╝');
console.log('');

const memHeader = typeof process !== 'undefined' && process.memoryUsage ? '    Heap Δ (MB)' : '';
const divider = '─'.repeat(76 + (memHeader ? 16 : 0));

console.log(padRight('Words', 12) + padRight('Time (ms)', 14) + padRight('ms/K words', 14) + padRight('Score', 10) + memHeader);
console.log(divider);

for (const size of SIZES) {
  const text = generateWords(size);
  const actualWords = text.split(/\s+/).length;

  const memBefore = typeof process !== 'undefined' && process.memoryUsage
    ? process.memoryUsage().heapUsed : 0;

  const t0 = performance.now();
  const result = analyzeText(text);
  const elapsed = performance.now() - t0;

  const memAfter = typeof process !== 'undefined' && process.memoryUsage
    ? process.memoryUsage().heapUsed : 0;

  const msPerK = (elapsed / actualWords) * 1000;
  const memDelta = memBefore ? ((memAfter - memBefore) / 1024 / 1024).toFixed(1) : '—';

  const line = padRight(actualWords.toLocaleString(), 12)
    + padLeft(elapsed.toFixed(1), 14)
    + padLeft(msPerK.toFixed(2), 14)
    + padLeft(String(result.score), 10)
    + (memHeader ? padLeft(memDelta, 16) : '');

  // Flag if over 1s target for 100K
  const flag = size >= 100_000 && elapsed > 1000 ? ' ⚠️ OVER TARGET' : '';
  console.log(line + flag);
}

console.log(divider);
console.log('');

// ── Cache performance ───────────────────────────────────────────────────────
console.log('📦 Cache Performance (50 entries, 10K word text)');
console.log(divider);

analysisCache.clear();
const cacheText = generateWords(10_000);

// Cold run (miss)
const t1 = performance.now();
analyzeText(cacheText);
const coldMs = performance.now() - t1;

// Hot run (hit)
const t2 = performance.now();
analyzeText(cacheText);
const hotMs = performance.now() - t2;

const cacheStats = analysisCache.stats();

console.log(padRight('Cold (cache miss)', 30) + padLeft(coldMs.toFixed(1) + ' ms', 16));
console.log(padRight('Hot  (cache hit)', 30) + padLeft(hotMs.toFixed(2) + ' ms', 16));
console.log(padRight('Speedup', 30) + padLeft((coldMs / hotMs).toFixed(0) + '×', 16));
console.log(padRight('Cache stats', 30) + `hits=${cacheStats.hits} misses=${cacheStats.misses} rate=${(cacheStats.hitRate * 100).toFixed(0)}%`);
console.log(divider);

// ── Memory summary ──────────────────────────────────────────────────────────
if (typeof process !== 'undefined' && process.memoryUsage) {
  const mem = process.memoryUsage();
  console.log('');
  console.log('🧠 Memory Usage');
  console.log(divider);
  console.log(padRight('RSS', 24) + padLeft((mem.rss / 1024 / 1024).toFixed(1) + ' MB', 16));
  console.log(padRight('Heap Total', 24) + padLeft((mem.heapTotal / 1024 / 1024).toFixed(1) + ' MB', 16));
  console.log(padRight('Heap Used', 24) + padLeft((mem.heapUsed / 1024 / 1024).toFixed(1) + ' MB', 16));
  console.log(padRight('External', 24) + padLeft((mem.external / 1024 / 1024).toFixed(1) + ' MB', 16));
  console.log(divider);
}

console.log('');
console.log('✅ Benchmark complete.');