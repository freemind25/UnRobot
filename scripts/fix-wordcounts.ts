/**
 * Script one-shot : corrige les wordCount du corpus N1.
 * Lit les fichiers, recalcule, et écrit les corrections.
 */
import { readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { countWords } from "../tests/fixtures/corpus-schema";

function fixWordCounts(filePath: string) {
  let content = readFileSync(filePath, "utf-8");
  // Match wordCount: NUMBER patterns
  const regex = /wordCount:\s*(\d+)/g;
  let match;
  let fixes = 0;

  while ((match = regex.exec(content)) !== null) {
    const declared = parseInt(match[1]);
    // Find the nearest text: "..." before this wordCount
    const before = content.slice(Math.max(0, match.index - 2000), match.index);
    const textMatch = before.match(/text:\s*"((?:[^"\\]|\\.)*)"\s*,?\s*$/s);
    if (textMatch) {
      const text = textMatch[1]
        .replace(/\\n/g, "\n")
        .replace(/\\"/g, '"')
        .replace(/\\\\/g, "\\");
      const actual = countWords(text);
      if (actual !== declared) {
        const oldStr = `wordCount: ${declared}`;
        const newStr = `wordCount: ${actual}`;
        content = content.slice(0, match.index) + content.slice(match.index).replace(oldStr, newStr);
        regex.lastIndex = match.index + newStr.length;
        fixes++;
      }
    }
  }

  if (fixes > 0) {
    writeFileSync(filePath, content, "utf-8");
    console.log(`${filePath}: ${fixes} wordCount(s) corrigé(s)`);
  } else {
    console.log(`${filePath}: déjà correct`);
  }
}

const base = "/home/z/my-project/tests/datasets/n1";
fixWordCounts(join(base, "corpus-n1.ts"));
fixWordCounts(join(base, "corpus-n1-supplement.ts"));