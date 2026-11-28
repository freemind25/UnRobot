import { readFileSync, writeFileSync, readdirSync } from "fs";
import { join } from "path";

// --- Configuration ---
const DATASETS_DIR = join(process.cwd(), "public", "datasets");
const OUTPUT_FILE = join(DATASETS_DIR, "UnRobot_Dataset_Master_Cleaned.json");
const MIN_TEXT_LENGTH = 200;

// --- Types ---
interface RawSample {
  text?: string;
  label?: string;
  [key: string]: unknown;
}

interface CleanSample {
  text: string;
  label: string;
  source: string;
}

interface OutputStats {
  original: number;
  unique: number;
  filtered: number;
  ai: number;
  human: number;
}

interface OutputData {
  generatedAt: string;
  stats: OutputStats;
  samples: CleanSample[];
}

// --- Helpers ---
function normalizeText(text: string): string {
  return text.toLowerCase().trim().replace(/\s+/g, " ");
}

// --- Main ---
function main() {
  console.log("=".repeat(60));
  console.log("  UnRobot V2 — Dataset Deduplication & Cleaning Script");
  console.log("=".repeat(60));
  console.log();

  // 1. Read all .json files from public/datasets/
  const files = readdirSync(DATASETS_DIR)
    .filter((f) => f.endsWith(".json") && f !== "UnRobot_Dataset_Master_Cleaned.json")
    .sort();

  console.log(`Found ${files.length} dataset files:\n`);
  const allSamples: Array<{ text: string; label: string; source: string; normalizedText: string }> = [];

  for (const file of files) {
    const filePath = join(DATASETS_DIR, file);
    const raw = JSON.parse(readFileSync(filePath, "utf-8")) as RawSample[];

    if (!Array.isArray(raw)) {
      console.warn(`  ⚠  Skipping ${file} — not an array`);
      continue;
    }

    let count = 0;
    for (const item of raw) {
      if (typeof item.text === "string" && typeof item.label === "string") {
        allSamples.push({
          text: item.text,
          label: item.label.toLowerCase() === "ai" ? "ai" : "human",
          source: file,
          normalizedText: normalizeText(item.text),
        });
        count++;
      }
    }
    console.log(`  ✓ ${file} — ${count} samples loaded`);
  }

  console.log();
  const totalOriginal = allSamples.length;
  console.log(`Total samples loaded: ${totalOriginal}`);
  console.log();

  // 2. Deduplicate by normalized text (keep first occurrence)
  const seen = new Map<string, number>();
  const uniqueSamples: typeof allSamples = [];

  for (const sample of allSamples) {
    if (!seen.has(sample.normalizedText)) {
      seen.set(sample.normalizedText, uniqueSamples.length);
      uniqueSamples.push(sample);
    }
  }

  const duplicatesRemoved = totalOriginal - uniqueSamples.length;
  console.log(`After deduplication: ${uniqueSamples.length} unique samples (${duplicatesRemoved} duplicates removed, ${(duplicatesRemoved / totalOriginal * 100).toFixed(1)}%)`);
  console.log();

  // 3. Filter out texts shorter than 200 characters
  const filteredSamples = uniqueSamples.filter((s) => s.text.length >= MIN_TEXT_LENGTH);
  const shortTextsRemoved = uniqueSamples.length - filteredSamples.length;

  console.log(`After length filter (≥${MIN_TEXT_LENGTH} chars): ${filteredSamples.length} samples (${shortTextsRemoved} removed)`);
  console.log();

  // 4. Per-label counts
  let aiCount = 0;
  let humanCount = 0;
  for (const s of filteredSamples) {
    if (s.label === "ai") aiCount++;
    else humanCount++;
  }

  console.log("Per-label breakdown:");
  console.log(`  AI samples:    ${aiCount}`);
  console.log(`  Human samples: ${humanCount}`);
  console.log();

  // 5. Per-source breakdown
  const bySource = new Map<string, { ai: number; human: number }>();
  for (const s of filteredSamples) {
    const entry = bySource.get(s.source) ?? { ai: 0, human: 0 };
    if (s.label === "ai") entry.ai++;
    else entry.human++;
    bySource.set(s.source, entry);
  }

  console.log("Per-source breakdown (after cleaning):");
  for (const [source, counts] of [...bySource.entries()].sort()) {
    console.log(`  ${source}`);
    console.log(`    AI: ${counts.ai}  |  Human: ${counts.human}  |  Total: ${counts.ai + counts.human}`);
  }
  console.log();

  // 6. Build output
  const output: OutputData = {
    generatedAt: new Date().toISOString(),
    stats: {
      original: totalOriginal,
      unique: uniqueSamples.length,
      filtered: filteredSamples.length,
      ai: aiCount,
      human: humanCount,
    },
    samples: filteredSamples.map(({ text, label, source }) => ({ text, label, source })),
  };

  writeFileSync(OUTPUT_FILE, JSON.stringify(output, null, 2), "utf-8");
  console.log(`✅ Cleaned dataset saved to: ${OUTPUT_FILE}`);
  console.log();
  console.log("=".repeat(60));
  console.log("  SUMMARY");
  console.log("=".repeat(60));
  console.log(`  Original samples:       ${totalOriginal}`);
  console.log(`  After dedup:            ${uniqueSamples.length}`);
  console.log(`  After length filter:    ${filteredSamples.length}`);
  console.log(`  AI samples:             ${aiCount}`);
  console.log(`  Human samples:          ${humanCount}`);
  console.log("=".repeat(60));
}

main();