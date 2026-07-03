/**
 * Script one-shot pour capturer les scores de référence.
 * À exécuter une seule fois pour générer les valeurs attendues.
 *
 * Usage : npx tsx src/lib/__tests__/capture-snapshots.ts
 */
import { analyzeText } from "../textAnalysis";
import { SNAPSHOT_CORPUS } from "./corpus";

for (const { id, text } of SNAPSHOT_CORPUS) {
  const r = analyzeText(text);
  console.log(`  { id: "${id}"`);
  console.log(`    score: ${r.score}, burstiness: ${r.burstinessScore}, vocabulary: ${r.vocabularyScore}`);
  console.log(`    transition: ${r.transitionScore}, perfection: ${r.perfectionScore}, voice: ${r.voiceScore}`);
  console.log(`    perplexity: ${r.perplexityScore}, depth: ${r.depthScore}, structure: ${r.structureScore}`);
  console.log(`    semanticRepetition: ${r.semanticRepetitionScore}, personalization: ${r.personalizationScore}`);
  console.log(`    paraphrase: ${r.paraphraseScore}, style: ${r.styleScore}`);
  console.log(`    paragraphBalance: ${r.paragraphBalanceScore}, entropy: ${r.entropyScore}`);
  console.log(`    compressionRatio: ${r.compressionRatioScore}, zipf: ${r.zipfScore}`);
  console.log(`    passiveVoice: ${r.passiveVoiceScore}, humanization: ${r.humanizationScore}`);
  console.log(`    sucks: ${r.sucksScore}, patternCount: ${r.patternCount}`);
  console.log(`    classification: "${r.classification}"`);
  console.log(`    details: ${r.details.length}, checklist: ${r.checklist.length}`);
  console.log("  },");
}