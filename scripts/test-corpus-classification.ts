import { analyzeText } from '../src/lib/textAnalysis';
import { readFileSync } from 'fs';

function test(name: string, data: any[], n: number) {
  let human = 0, ai = 0, indet = 0;
  const scores: number[] = [];
  for (const e of data.slice(0, n)) {
    const r = analyzeText(e.text);
    scores.push(r.score);
    if (r.classification === 'human') human++;
    else if (r.classification === 'ai') ai++;
    else indet++;
  }
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  console.log(`${name} (${n} extraits)`);
  console.log(`  human=${human} ai=${ai} indeterminate=${indet}`);
  console.log(`  Score moyen: ${avg.toFixed(1)}`);
  console.log();
}

const s001 = JSON.parse(readFileSync('datasets/v3/S-001.json', 'utf-8'));
const s002 = JSON.parse(readFileSync('datasets/v3/S-002.json', 'utf-8'));
const s004 = JSON.parse(readFileSync('datasets/v3/S-004.json', 'utf-8'));

test('S-001 Académique (Zola, Rousseau, Simone Weil)', s001, 20);
test('S-002 Journalistique (Le Monde Diplomatique)', s002, 20);
test('S-004 Littérature (Hugo, Dumas, Baudelaire, Maupassant)', s004, 20);