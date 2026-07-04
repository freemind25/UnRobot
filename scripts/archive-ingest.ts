/**
 * Archive.org Ingestion Script — UnRobot Corpus Builder
 *
 * Downloads real French human-written texts from archive.org,
 * cleans OCR artifacts, splits into 300-2000 word chunks,
 * and converts to CorpusEntry format for the Observatory corpus system.
 *
 * Usage:
 *   npx tsx scripts/archive-ingest.ts --corpus S-002 --max-books 10
 *   npx tsx scripts/archive-ingest.ts --corpus S-001 --max-books 5
 *   npx tsx scripts/archive-ingest.ts --corpus S-002 --list-only
 *   npx tsx scripts/archive-ingest.ts --all
 *
 * Requires: curl (for downloads), Node.js 20+
 */

import { createHash } from "crypto";
import { writeFileSync, mkdirSync, existsSync, readdirSync, readFileSync } from "fs";
import { join } from "path";
import { execSync } from "child_process";

// ── Types ────────────────────────────────────────────────────────────────

interface CorpusEntry {
  id: string;
  corpusId: string;
  source: "human" | "ai" | "humanized";
  domain: "academic" | "journalistic" | "technical" | "creative" | "conversational";
  language: "fr" | "en";
  text: string;
  metadata: {
    wordCount: number;
    sentenceCount: number;
    charCount: number;
    collectedAt: string;
    collectedBy: string;
    sourceUrl?: string;
    qualityFlag: "verified" | "estimated" | "synthetic";
  };
}

interface ArchiveDoc {
  identifier: string;
  title: string;
  creator?: string | string[];
  downloads?: number;
  publicdate?: string;
}

// ── Constants ────────────────────────────────────────────────────────────

const OUTPUT_DIR = "datasets/v3";
const MIN_CHUNK_WORDS = 300;
const MAX_CHUNK_WORDS = 2000;
const TARGET_CHUNK_WORDS = 800;
const ARCHIVE_BASE = "https://archive.org/download";

const CORPUS_SEARCHES: Record<string, { query: string; domain: CorpusEntry["domain"]; label: string }> = {
  "S-001": {
    query: 'language:French AND mediatype:texts AND (creator:"Voltaire" OR creator:"Rousseau" OR creator:"Montesquieu" OR creator:"Diderot" OR creator:"Zola" OR creator:"Descartes" OR creator:"Bergson" OR creator:"Comte" OR subject:"philosophie" OR subject:"sociologie")',
    domain: "academic",
    label: "Corpus Académique",
  },
  "S-002": {
    query: 'language:French AND mediatype:texts AND (title:"Le Monde Diplomatique" OR subject:"périodique" OR subject:"periodical" OR title:"journal" OR title:"revue" OR title:"magazine")',
    domain: "journalistic",
    label: "Corpus Journalistique",
  },
  "S-003": {
    query: 'language:French AND mediatype:texts AND (subject:"law" OR subject:"droit" OR subject:"législation" OR title:"code civil" OR title:"jurisprudence")',
    domain: "technical",
    label: "Corpus Technique/Juridique",
  },
  "S-004": {
    query: 'language:French AND mediatype:texts AND (creator:"Hugo" OR creator:"Dumas" OR creator:"Balzac" OR creator:"Flaubert" OR creator:"Maupassant" OR creator:"Zola" OR creator:"Baudelaire" OR creator:"Sand" OR creator:"Verne" OR creator:"Proust" OR creator:"Camus" OR creator:"Sartre")',
    domain: "creative",
    label: "Corpus Littérature (creative)",
  },
};

// ── CLI Parsing ───────────────────────────────────────────────────────────

function parseArgs(): { corpus: string; maxBooks: number; listOnly: boolean; all: boolean } {
  const args = process.argv.slice(2);
  let corpus = "S-002";
  let maxBooks = 5;
  let listOnly = false;
  let all = false;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--corpus" && args[i + 1]) { corpus = args[++i]!; }
    if (args[i] === "--max-books" && args[i + 1]) { maxBooks = parseInt(args[++i]!, 10); }
    if (args[i] === "--list-only") { listOnly = true; }
    if (args[i] === "--all") { all = true; maxBooks = 3; } // 3 books per corpus to start
  }

  return { corpus, maxBooks, listOnly, all };
}

// ── Archive.org API ───────────────────────────────────────────────────────

function searchArchive(query: string, rows: number): ArchiveDoc[] {
  const encoded = encodeURIComponent(query);
  const url = `https://archive.org/advancedsearch.php?q=${encoded}&fl[]=identifier,title,creator,downloads,publicdate&sort[]=downloads+desc&rows=${rows}&output=json`;

  try {
    const raw = execSync(`curl -s "${url}"`, { timeout: 30000, encoding: "utf-8" });
    const data = JSON.parse(raw);
    return data.response?.docs ?? [];
  } catch (e) {
    console.error(`  ⚠️ Search failed: ${e}`);
    return [];
  }
}

function getDownloadableFiles(identifier: string): Array<{ name: string; url: string; size: number }> {
  try {
    const raw = execSync(`curl -s "https://archive.org/metadata/${identifier}"`, {
      timeout: 15000,
      encoding: "utf-8",
    });
    const meta = JSON.parse(raw);
    const files: Array<{ name: string; url: string; size: number }> = [];

    for (const f of meta.files ?? []) {
      const name: string = f.name ?? "";
      const nl = name.toLowerCase();
      if (
        name.endsWith("_djvu.txt") ||
        name.endsWith("_hocr_searchtext.txt.gz") ||
        (nl.endsWith(".txt") && !nl.includes("flippy") && !nl.includes("meta") && !nl.includes("json"))
      ) {
        files.push({
          name,
          url: `${ARCHIVE_BASE}/${identifier}/${name}`,
          size: f.size ?? 0,
        });
      }
    }

    // Sort by quality preference
    const priority = (n: string) => {
      if (n.endsWith("_flippy.txt")) return 0;
      if (n.endsWith("_djvu.txt")) return 1;
      if (n.endsWith("_hocr_searchtext.txt.gz")) return 2;
      return 3; // PDF — not directly usable
    };
    files.sort((a, b) => priority(a.name) - priority(b.name));

    return files;
  } catch {
    return [];
  }
}

function downloadText(url: string): string {
  try {
    // URL-encode the filename part (handles spaces, commas, accents)
    const parts = url.split("/");
    const base = parts.slice(0, -1).join("/");
    const filename = encodeURIComponent(parts[parts.length - 1]!);
    const safeUrl = `${base}/${filename}`;

    if (url.endsWith(".gz")) {
      return execSync(`curl -sL '${safeUrl}' | gunzip`, { timeout: 30000, encoding: "utf-8" });
    }
    return execSync(`curl -sL '${safeUrl}'`, { timeout: 30000, encoding: "utf-8" });
  } catch (e) {
    console.error(`  ⚠️ Download failed: ${url.slice(0, 80)}...`);
    return "";
  }
}

// ── OCR Cleaning ──────────────────────────────────────────────────────────

function cleanOCR(text: string): string {
  let cleaned = text;

  // Remove OCR garbage lines (mostly non-alpha characters)
  cleaned = cleaned
    .split("\n")
    .filter((line) => {
      const alpha = (line.match(/[a-zA-ZÀ-ÿ]/g) ?? []).length;
      const total = line.replace(/\s/g, "").length;
      return total === 0 || alpha / total > 0.5; // Keep if mostly alphabetic
    })
    .join("\n");

  // Remove page numbers, headers, footers (standalone short lines with mostly digits)
  cleaned = cleaned.replace(/^\s*\d{1,4}\s*$/gm, "");

  // Remove common OCR artifacts
  cleaned = cleaned.replace(/[□◇○●■▪▸►‹›«»""''''``''′″]/g, (match) => {
    if (match === "«" || match === "»") return match; // Keep French quotes
    return " ";
  });

  // Fix common OCR misreads
  cleaned = cleaned.replace(/\bI\s/g, "l "); // Capital I → l in French
  cleaned = cleaned.replace(/\bl\s+'(?=[a-zàâéèêëïîôùûüÿçœæ])/g, "l'"); // l ' → l'
  cleaned = cleaned.replace(/\b([A-Z])\s+([a-zàâéèêëïîôùûüÿçœæ])/g, "$1$2"); // Bad word breaks
  cleaned = cleaned.replace(/ﬁ/g, "fi");
  cleaned = cleaned.replace(/ﬂ/g, "fl");
  cleaned = cleaned.replace(/ﬀ/g, "ff");

  // Remove excessive whitespace
  cleaned = cleaned.replace(/[ \t]+/g, " ");
  cleaned = cleaned.replace(/\n{3,}/g, "\n\n");

  // Remove lines that are clearly metadata (ISBN, shelf numbers, etc.)
  cleaned = cleaned
    .split("\n")
    .filter((line) => {
      const trimmed = line.trim();
      if (trimmed.length === 0) return true;
      // Remove lines like "SHELF NUMBER", "SOURCE:", "Entered, according to Act"
      if (/^(SHELF|SOURCE|ENTERED|PUBLISHED|PRESS|COPYRIGHT|ISBN|OCRL)/i.test(trimmed)) return false;
      // Remove lines that are mostly uppercase and short (likely headers)
      if (trimmed.length < 60 && trimmed === trimmed.toUpperCase() && /[A-Z]/.test(trimmed)) return false;
      // Remove lines with only numbers and punctuation
      if ((trimmed.match(/[0-9]/g) ?? []).length > trimmed.length * 0.7) return false;
      return true;
    })
    .join("\n");

  return cleaned.trim();
}

// ── Text Chunking ─────────────────────────────────────────────────────────

function splitIntoChunks(
  text: string,
  corpusId: string,
  identifier: string,
  domain: CorpusEntry["domain"],
): CorpusEntry[] {
  // Split into paragraphs
  const paragraphs = text.split(/\n\n+/).filter((p) => p.trim().length > 100);
  if (paragraphs.length === 0) return [];

  const entries: CorpusEntry[] = [];
  let currentChunk = "";
  let currentWordCount = 0;
  let chunkIndex = 0;

  for (const para of paragraphs) {
    const paraWords = para.trim().split(/\s+/).length;

    // If adding this paragraph would exceed max, save current and start new
    if (currentWordCount + paraWords > MAX_CHUNK_WORDS && currentWordCount >= MIN_CHUNK_WORDS) {
      entries.push(buildEntry(currentChunk, corpusId, identifier, domain, chunkIndex));
      chunkIndex++;
      currentChunk = para.trim();
      currentWordCount = paraWords;
    } else {
      currentChunk += (currentChunk ? "\n\n" : "") + para.trim();
      currentWordCount += paraWords;
    }
  }

  // Save last chunk if it meets minimum
  if (currentWordCount >= MIN_CHUNK_WORDS) {
    entries.push(buildEntry(currentChunk, corpusId, identifier, domain, chunkIndex));
  }

  return entries;
}

function buildEntry(
  text: string,
  corpusId: string,
  identifier: string,
  domain: CorpusEntry["domain"],
  index: number,
): CorpusEntry {
  const words = text.split(/\s+/);
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0);

  return {
    id: `${corpusId.toLowerCase()}-archive-${identifier.slice(0, 12)}-${String(index).padStart(4, "0")}`,
    corpusId,
    source: "human",
    domain,
    language: "fr",
    text,
    metadata: {
      wordCount: words.length,
      sentenceCount: sentences.length,
      charCount: text.length,
      collectedAt: new Date().toISOString(),
      collectedBy: "archive.org-ingest",
      sourceUrl: `${ARCHIVE_BASE}/${identifier}`,
      qualityFlag: "estimated", // OCR quality, not verified word-for-word
    },
  };
}

// ── Main Pipeline ────────────────────────────────────────────────────────

async function ingestCorpus(corpusId: string, maxBooks: number, listOnly: boolean) {
  const config = CORPUS_SEARCHES[corpusId];
  if (!config) {
    console.error(`❌ Corpus inconnu: ${corpusId}. Disponibles: ${Object.keys(CORPUS_SEARCHES).join(", ")}`);
    return 0;
  }

  console.log(`\n${"═".repeat(72)}`);
  console.log(`  ${config.label} (${corpusId})`);
  console.log(`  Domaine: ${config.domain}`);
  console.log(`${"═".repeat(72)}`);

  // Step 1: Search
  console.log(`\n  🔍 Recherche archive.org...`);
  const docs = searchArchive(config.query, 100);
  console.log(`  ${docs.length} documents trouvés`);

  // Filter out non-French or problematic entries
  const filtered = docs.filter((d) => {
    const id = d.identifier ?? "";
    // Skip if clearly not French (arabic, chinese, etc. in identifier)
    if (/arabic|chinese|japanese|korean|sanskrit|tamil/i.test(id)) return false;
    return true;
  });

  console.log(`  ${filtered.length} documents filtrés`);

  if (listOnly) {
    console.log(`\n  📋 Liste des ${Math.min(maxBooks, filtered.length)} premiers:\n`);
    for (const doc of filtered.slice(0, maxBooks)) {
      const creator = Array.isArray(doc.creator) ? doc.creator[0] : doc.creator ?? "?";
      console.log(`    [${String(doc.downloads ?? 0).padStart(7)} dl] ${doc.title?.slice(0, 65)}`);
      console.log(`             ${creator} — ${doc.identifier}`);
    }
    return 0;
  }

  // Step 2: Download and process
  const allEntries: CorpusEntry[] = [];
  const booksToProcess = filtered.slice(0, maxBooks);

  for (let i = 0; i < booksToProcess.length; i++) {
    const doc = booksToProcess[i]!;
    const id = doc.identifier;
    const title = doc.title ?? id;
    const creator = Array.isArray(doc.creator) ? doc.creator[0] : doc.creator ?? "?";

    console.log(`\n  📖 [${i + 1}/${booksToProcess.length}] ${title.slice(0, 60)}`);
    console.log(`     Auteur: ${creator} | ID: ${id}`);

    // Get downloadable files
    const files = getDownloadableFiles(id);
    const textFile = files.find((f) => f.name.endsWith(".txt"));

    if (!textFile) {
      console.log(`     ⚠️ Aucun fichier texte trouvé, skipped`);
      continue;
    }

    console.log(`     ⬇️  Téléchargement: ${textFile.name} (${(textFile.size / 1024).toFixed(0)} Ko)`);

    // Download
    const raw = downloadText(textFile.url);
    if (!raw || raw.length < 500) {
      console.log(`     ⚠️ Texte vide ou trop court, skipped`);
      continue;
    }

    // Clean OCR
    const cleaned = cleanOCR(raw);
    const wordCount = cleaned.split(/\s+/).length;
    console.log(`     🧹 Nettoyé: ${raw.length} → ${cleaned.length} car. (${wordCount} mots)`);

    if (wordCount < 200) {
      console.log(`     ⚠️ Trop court après nettoyage, skipped`);
      continue;
    }

    // Chunk
    const chunks = splitIntoChunks(cleaned, corpusId, id, config.domain);
    console.log(`     ✂️  Découpé en ${chunks.length} extraits (${MIN_CHUNK_WORDS}-${MAX_CHUNK_WORDS} mots)`);

    allEntries.push(...chunks);
  }

  // Step 3: Save
  if (allEntries.length === 0) {
    console.log(`\n  ⚠️ Aucun extrait généré.`);
    return 0;
  }

  // Ensure output dir exists
  if (!existsSync(OUTPUT_DIR)) {
    mkdirSync(OUTPUT_DIR, { recursive: true });
  }

  // Write entries
  const entriesPath = join(OUTPUT_DIR, `${corpusId}.json`);
  const existing: CorpusEntry[] = existsSync(entriesPath)
    ? JSON.parse(readFileSync(entriesPath, "utf-8"))
    : [];

  const merged = [...existing, ...allEntries];
  // Deduplicate by id
  const seen = new Set<string>();
  const deduped = merged.filter((e) => {
    if (seen.has(e.id)) return false;
    seen.add(e.id);
    return true;
  });

  writeFileSync(entriesPath, JSON.stringify(deduped, null, 2));

  // Write manifest
  const manifest = buildManifest(corpusId, deduped, config.domain, config.label);
  const manifestPath = join(OUTPUT_DIR, `${corpusId}-manifest.json`);
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

  // Stats
  const totalWords = deduped.reduce((s, e) => s + e.metadata.wordCount, 0);
  console.log(`\n  ${"─".repeat(50)}`);
  console.log(`  ✅ ${corpusId}: ${deduped.length} extraits, ${totalWords.toLocaleString()} mots total`);
  console.log(`  📁 ${entriesPath}`);
  console.log(`  📁 ${manifestPath}`);

  return deduped.length;
}

function buildManifest(
  corpusId: string,
  entries: CorpusEntry[],
  domain: string,
  label: string,
) {
  const wordCounts = entries.map((e) => e.metadata.wordCount);
  const avgWords = wordCounts.reduce((a, b) => a + b, 0) / Math.max(wordCounts.length, 1);

  return {
    id: corpusId,
    label,
    description: `Corpus de textes français authentiques depuis archive.org — domaine ${domain}`,
    version: "1.0.0",
    domain,
    language: "fr",
    source: "archive.org",
    createdAt: new Date().toISOString(),
    entries: entries.length,
    statistics: {
      totalWords: wordCounts.reduce((a, b) => a + b, 0),
      avgWordsPerEntry: Math.round(avgWords),
      minWords: Math.min(...wordCounts),
      maxWords: Math.max(...wordCounts),
      totalChars: entries.reduce((s, e) => s + e.metadata.charCount, 0),
      avgSentencesPerEntry: Math.round(
        entries.reduce((s, e) => s + e.metadata.sentenceCount, 0) / Math.max(entries.length, 1),
      ),
    },
    checksum: createHash("sha256")
      .update(entries.map((e) => e.id + e.text.slice(0, 100)).join("|"))
      .digest("hex"),
  };
}

// ── Entry Point ───────────────────────────────────────────────────────────

async function main() {
  const { corpus, maxBooks, listOnly, all } = parseArgs();

  console.log("╔════════════════════════════════════════════════════════════╗");
  console.log("║  UNROBOT — ARCHIVE.ORG CORPUS INGESTION                  ║");
  console.log("╚════════════════════════════════════════════════════════════╝");

  if (all) {
    let total = 0;
    for (const cid of Object.keys(CORPUS_SEARCHES)) {
      total += await ingestCorpus(cid, maxBooks, listOnly);
    }
    console.log(`\n${"═".repeat(72)}`);
    console.log(`  🎉 TOTAL: ${total} extraits ingérés`);
    console.log(`${"═".repeat(72)}`);
  } else {
    await ingestCorpus(corpus, maxBooks, listOnly);
  }
}

main().catch((e) => {
  console.error("Fatal error:", e);
  process.exit(1);
});