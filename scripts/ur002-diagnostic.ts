/**
 * UR-002 Diagnostic: Measure indeterminate zone rate on extended corpus
 * and identify optimization targets.
 */
import { analyzeText } from '../src/lib/textAnalysis'
import { EXTENDED_CORPUS } from '../src/lib/extendedCorpus'

const results: { id: string; source: string; score: number; classification: string; label: string }[] = []

for (const entry of EXTENDED_CORPUS) {
  const r = analyzeText(entry.text)
  results.push({
    id: entry.id,
    source: entry.source,
    score: r.score,
    classification: r.classification,
    label: r.classificationLabel,
  })
}

// Summary
const bySource = new Map<string, typeof results>()
for (const r of results) {
  if (!bySource.has(r.source)) bySource.set(r.source, [])
  bySource.get(r.source)!.push(r)
}

console.log('=== UR-002 Indeterminate Zone Diagnostic ===\n')

let total = 0, human = 0, ai = 0, indet = 0, insuf = 0
for (const [source, entries] of bySource) {
  const h = entries.filter(e => e.classification === 'human').length
  const a = entries.filter(e => e.classification === 'ai').length
  const i = entries.filter(e => e.classification === 'indeterminate').length
  const s = entries.filter(e => e.classification === 'insufficient').length
  human += h; ai += a; indet += i; insuf += s; total += entries.length
  const avgScore = entries.reduce((sum, e) => sum + e.score, 0) / entries.length
  console.log(`${source.padEnd(12)} | avg=${avgScore.toFixed(1).padStart(5)} | H:${String(h).padStart(2)} A:${String(a).padStart(2)} I:${String(i).padStart(2)} S:${String(s).padStart(2)}`)
}

console.log(`\n${'TOTAL'.padEnd(12)} |          | H:${String(human).padStart(2)} A:${String(ai).padStart(2)} I:${String(indet).padStart(2)} S:${String(insuf).padStart(2)}`)
console.log(`Indeterminate rate: ${total > 0 ? ((indet / total) * 100).toFixed(1) : 0}% (${indet}/${total})`)

// Show indeterminate texts detail
const indetEntries = results.filter(r => r.classification === 'indeterminate')
if (indetEntries.length > 0) {
  console.log('\n=== Indeterminate entries ===')
  for (const e of indetEntries) {
    console.log(`  ${e.id.padEnd(30)} score=${e.score.toFixed(1).padStart(5)} | ${e.source}`)
  }
}

// Show per-module scores for indeterminate texts
if (indetEntries.length > 0) {
  console.log('\n=== Per-module scores for indeterminate texts ===')
  for (const e of indetEntries) {
    const r = analyzeText(EXTENDED_CORPUS.find(c => c.id === e.id)!.text)
    const modules = [
      ['burstiness', r.burstinessScore],
      ['transition', r.transitionScore],
      ['perfection', r.perfectionScore],
      ['voice', r.voiceScore],
      ['perplexity', r.perplexityScore],
      ['vocabulary', r.vocabularyScore],
      ['depth', r.depthScore],
      ['structure', r.structureScore],
      ['repetition', r.semanticRepetitionScore],
      ['personal', r.personalizationScore],
      ['paraphrase', r.paraphraseScore],
      ['style', r.styleScore],
      ['forensics', r.forensicsScore],
    ]
    const high = modules.filter(([, s]) => s > 20).sort((a, b) => b[1] - a[1])
    console.log(`\n  ${e.id}:`)
    for (const [name, score] of high) {
      console.log(`    ${name.padEnd(15)} = ${score.toFixed(1)}`)
    }
  }
}