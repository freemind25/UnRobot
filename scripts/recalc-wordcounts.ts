/**
 * Script one-shot : recalcule les wordCount du corpus N1.
 */
import { CORPUS_N1_FULL } from "../tests/datasets/n1/index";
import { countWords } from "../tests/fixtures/corpus-schema";

for (const t of CORPUS_N1_FULL) {
  const actual = countWords(t.text);
  if (actual !== t.wordCount) {
    console.log(`${t.id}: ${t.wordCount} → ${actual} (diff: ${actual - t.wordCount})`);
  }
}