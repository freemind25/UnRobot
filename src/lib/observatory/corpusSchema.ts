/**
 * UnRobot Observatory — Corpus Schemas (S-001 to S-005)
 *
 * Canonical types and definitions for the five baseline corpora used
 * to train, calibrate, and benchmark the AI-text detection pipeline.
 *
 * Vague 3 — Scientific Validation Infrastructure:
 * Additional types, enums, and utility functions for corpus manifests,
 * benchmark results, and statistical computation.
 */

import { createHash } from "node:crypto";

// ---------------------------------------------------------------------------
// V3 — CorpusType enum
// ---------------------------------------------------------------------------

export enum CorpusType {
  ACADEMIC = "academic",
  JOURNALISTIC = "journalistic",
  TECHNICAL = "technical",
  AI_GENERATED = "ai_generated",
  HUMANIZED = "humanized",
}

// ---------------------------------------------------------------------------
// V3 — LLMPSource enum
// ---------------------------------------------------------------------------

export enum LLMPSource {
  GPT5 = "gpt-5",
  CLAUDE = "claude",
  GEMINI = "gemini",
  MISTRAL = "mistral",
  LLAMA = "llama",
  HUMAN = "human",
}

// ---------------------------------------------------------------------------
// V3 — CorpusStatistics
// ---------------------------------------------------------------------------

export interface CorpusStatistics {
  totalSamples: number;
  avgWordCount: number;
  minWordCount: number;
  maxWordCount: number;
  avgSentenceCount: number;
  domainDistribution: Record<string, number>;
  lengthDistribution: { short: number; medium: number; long: number }; // <200, 200-500, >500 words
}

// ---------------------------------------------------------------------------
// V3 — CorpusAnnotation
// ---------------------------------------------------------------------------

export interface CorpusAnnotation {
  sampleIndex: number;
  aiScore: number;
  classification: "human" | "ai" | "indeterminate" | "insufficient";
  metrics: Record<string, number>;
  notes?: string;
}

// ---------------------------------------------------------------------------
// V3 — CorpusManifest (Vague 3 scientific-validation manifest)
// ---------------------------------------------------------------------------

export interface V3CorpusManifest {
  id: string;
  name: string;
  version: string; // semver
  type: CorpusType;
  source: LLMPSource | "human";
  language: "fr" | "en";
  createdAt: string;
  checksum: string; // SHA-256
  stats: CorpusStatistics;
  annotations?: CorpusAnnotation[];
}

// ---------------------------------------------------------------------------
// V3 — BenchmarkResult (Vague 3 benchmark result)
// ---------------------------------------------------------------------------

export interface V3BenchmarkResult {
  benchmarkId: string;
  corpusId: string;
  version: string;
  timestamp: string;
  metrics: {
    precision: number;
    recall: number;
    f1Score: number;
    accuracy: number;
    falsePositiveRate: number;
    falseNegativeRate: number;
    indeterminateRate: number;
  };
  perDomainMetrics?: Record<string, { precision: number; recall: number; f1Score: number }>;
  perLengthMetrics?: Record<string, { precision: number; recall: number; f1Score: number }>;
}

// ---------------------------------------------------------------------------
// V3 — Utility: validateManifest
// ---------------------------------------------------------------------------

const HEX_64_RE = /^[a-f0-9]{64}$/;
const SEMVER_RE = /^\d+\.\d+\.\d+$/;

/**
 * Valide un manifeste V3CorpusManifest. Retourne un tableau d'erreurs.
 * Un tableau vide signifie que le manifeste est valide.
 */
export function validateManifest(manifest: unknown): string[] {
  const errors: string[] = [];

  if (manifest === null || typeof manifest !== "object" || Array.isArray(manifest)) {
    return ["Le manifeste doit être un objet non nul"];
  }

  const m = manifest as Record<string, unknown>;

  if (typeof m.id !== "string" || m.id.trim().length === 0) {
    errors.push("id doit être une chaîne non vide");
  }

  if (typeof m.name !== "string" || m.name.trim().length === 0) {
    errors.push("name doit être une chaîne non vide");
  }

  if (typeof m.version !== "string" || !SEMVER_RE.test(m.version)) {
    errors.push("version doit respecter le format semver (ex: 1.0.0)");
  }

  const validTypes = new Set(Object.values(CorpusType));
  if (typeof m.type !== "string" || !validTypes.has(m.type as CorpusType)) {
    errors.push(`type doit être l'un des : ${[...validTypes].join(", ")}`);
  }

  const validSources = new Set([...Object.values(LLMPSource), "human"]);
  if (typeof m.source !== "string" || !validSources.has(m.source as LLMPSource | "human")) {
    errors.push(`source doit être l'un des : ${[...validSources].join(", ")}`);
  }

  if (m.language !== "fr" && m.language !== "en") {
    errors.push("language doit être 'fr' ou 'en'");
  }

  if (typeof m.createdAt !== "string" || isNaN(Date.parse(m.createdAt))) {
    errors.push("createdAt doit être une date ISO 8601 valide");
  }

  if (typeof m.checksum !== "string" || !HEX_64_RE.test(m.checksum)) {
    errors.push("checksum doit être une chaîne hexadécimale SHA-256 de 64 caractères");
  }

  if (typeof m.stats !== "object" || m.stats === null || Array.isArray(m.stats)) {
    errors.push("stats doit être un objet non nul");
  } else {
    const s = m.stats as Record<string, unknown>;
    if (typeof s.totalSamples !== "number" || s.totalSamples < 0) {
      errors.push("stats.totalSamples doit être un nombre positif ou nul");
    }
    if (typeof s.avgWordCount !== "number" || s.avgWordCount < 0) {
      errors.push("stats.avgWordCount doit être un nombre positif ou nul");
    }
    if (typeof s.minWordCount !== "number" || s.minWordCount < 0) {
      errors.push("stats.minWordCount doit être un nombre positif ou nul");
    }
    if (typeof s.maxWordCount !== "number" || s.maxWordCount < 0) {
      errors.push("stats.maxWordCount doit être un nombre positif ou nul");
    }
    if (typeof s.avgSentenceCount !== "number" || s.avgSentenceCount < 0) {
      errors.push("stats.avgSentenceCount doit être un nombre positif ou nul");
    }
  }

  return errors;
}

// ---------------------------------------------------------------------------
// V3 — Utility: computeCorpusStats
// ---------------------------------------------------------------------------

const WORD_RE = /\b[\wàâäéèêëîïôöùûüçÀÂÄÉÈÊËÎÏÔÖÙÛÜÇ]+\b/g;
const SENTENCE_RE = /[.!?]+(\s|$)/g;

/**
 * Calcule les statistiques d'un corpus à partir d'échantillons de texte.
 */
export function computeCorpusStats(samples: Array<{ text: string }>): CorpusStatistics {
  const totalSamples = samples.length;

  if (totalSamples === 0) {
    return {
      totalSamples: 0,
      avgWordCount: 0,
      minWordCount: 0,
      maxWordCount: 0,
      avgSentenceCount: 0,
      domainDistribution: {},
      lengthDistribution: { short: 0, medium: 0, long: 0 },
    };
  }

  const wordCounts: number[] = [];
  const sentenceCounts: number[] = [];
  let shortCount = 0;
  let mediumCount = 0;
  let longCount = 0;
  const domainDistribution: Record<string, number> = {};

  for (const sample of samples) {
    const words = sample.text.match(WORD_RE) || [];
    const wc = words.length;
    wordCounts.push(wc);

    const sentences = sample.text.match(SENTENCE_RE) || [];
    sentenceCounts.push(Math.max(sentences.length, 1));

    if (wc < 200) shortCount++;
    else if (wc <= 500) mediumCount++;
    else longCount++;

    // Use a default domain since we only have text
    const domain = "unknown";
    domainDistribution[domain] = (domainDistribution[domain] ?? 0) + 1;
  }

  const totalWords = wordCounts.reduce((a, b) => a + b, 0);
  const totalSentences = sentenceCounts.reduce((a, b) => a + b, 0);

  return {
    totalSamples,
    avgWordCount: Math.round((totalWords / totalSamples) * 100) / 100,
    minWordCount: Math.min(...wordCounts),
    maxWordCount: Math.max(...wordCounts),
    avgSentenceCount: Math.round((totalSentences / totalSamples) * 100) / 100,
    domainDistribution,
    lengthDistribution: { short: shortCount, medium: mediumCount, long: longCount },
  };
}

// ---------------------------------------------------------------------------
// V3 — Utility: computeSHA256
// ---------------------------------------------------------------------------

/**
 * Calcule un hachage SHA-256 d'une chaîne de caractères.
 * Utilise SubtleCrypto si disponible (navigateur), sinon node:crypto.
 */
export function computeSHA256(text: string): string {
  // En environnement Node.js, createHash est déjà importé
  return createHash("sha256").update(text, "utf-8").digest("hex");
}

// ---------------------------------------------------------------------------
// V3 — Utility: generateCorpusId
// ---------------------------------------------------------------------------

/**
 * Génère un identifiant de corpus déterministe à partir du type, source et langue.
 * Format : {type}-{source}-{langue}
 */
export function generateCorpusId(type: CorpusType, source: string, language: string): string {
  return `${type}-${source}-${language}`;
}

// ---------------------------------------------------------------------------
// 1. CorpusEntry — the canonical schema for all corpus entries
// ---------------------------------------------------------------------------

export interface CorpusEntry {
  /** Unique entry identifier, e.g. "acad-fr-001" */
  id: string;
  /** Which corpus this belongs to, e.g. "S-001" */
  corpusId: string;
  /** Provenance of the text */
  source: "human" | "ai" | "humanized";
  /** Domain category */
  domain: "academic" | "journalistic" | "technical" | "creative" | "conversational" | "essay";
  /** Language code */
  language: "fr" | "en";
  /** Which LLM generated the text (when source is "ai") */
  llmModel?: "gpt-5" | "claude" | "gemini" | "mistral" | null;
  /** Which humanizer tool was applied (when source is "humanized") */
  humanizer?: "quillbot" | "undetectable-ai" | null;
  /** The actual text content */
  text: string;
  metadata: {
    wordCount: number;
    sentenceCount: number;
    charCount: number;
    /** ISO 8601 timestamp of when the entry was collected */
    collectedAt: string;
    /** Who or what collected this entry */
    collectedBy: string;
    /** Original URL where the text was found (when applicable) */
    sourceUrl?: string;
    qualityFlag: "verified" | "estimated" | "synthetic";
  };
}

// ---------------------------------------------------------------------------
// 2. CorpusManifest — describes the current state of a corpus
// ---------------------------------------------------------------------------

export interface CorpusManifest {
  corpusId: string;
  name: string;
  description: string;
  version: string;
  language: ("fr" | "en")[];
  targetSize: number;
  currentSize: number;
  /** SHA-256 hex digest of the JSON-serialised entries array */
  checksum: string;
  stats: {
    totalWords: number;
    avgWordCount: number;
    minWordCount: number;
    maxWordCount: number;
    avgSentenceCount: number;
    /** e.g. { human: 250, ai: 250 } */
    sourceDistribution: Record<string, number>;
    /** e.g. { academic: 250, creative: 250 } */
    domainDistribution: Record<string, number>;
  };
  lastUpdated: string;
}

// ---------------------------------------------------------------------------
// 3. CORPUS_DEFINITIONS — the five corpus manifests (S-001 … S-005)
// ---------------------------------------------------------------------------

interface CorpusDefinition {
  corpusId: string;
  name: string;
  description: string;
  version: string;
  language: ("fr" | "en")[];
  targetSize: number;
}

export const CORPUS_DEFINITIONS: CorpusDefinition[] = [
  {
    corpusId: "S-001",
    name: "Corpus Académique",
    description:
      "Academic writing samples from peer-reviewed papers, theses, and scholarly articles. Balanced between human-authored and AI-generated academic prose in French and English.",
    version: "2026.07.0",
    language: ["fr", "en"],
    targetSize: 500,
  },
  {
    corpusId: "S-002",
    name: "Corpus Journalistique",
    description:
      "Journalistic writing from newspapers, magazines, and news websites. Covers human reporting and AI-generated news articles in French and English.",
    version: "2026.07.0",
    language: ["fr", "en"],
    targetSize: 500,
  },
  {
    corpusId: "S-003",
    name: "Corpus Technique",
    description:
      "Technical documentation, API references, engineering specifications, and scientific reports in French and English.",
    version: "2026.07.0",
    language: ["fr", "en"],
    targetSize: 300,
  },
  {
    corpusId: "S-004",
    name: "Corpus IA Générée",
    description:
      "AI-generated text across domains, with 250 samples per model (gpt-5, claude, gemini, mistral). Used for model-specific detection calibration.",
    version: "2026.07.0",
    language: ["fr", "en"],
    targetSize: 1000,
  },
  {
    corpusId: "S-005",
    name: "Corpus Humanisé",
    description:
      "AI-generated text that has been processed through humanization tools (QuillBot, Undetectable AI, etc.). Used for adversarial robustness testing.",
    version: "2026.07.0",
    language: ["fr", "en"],
    targetSize: 300,
  },
  {
    corpusId: "S-006",
    name: "Corpus AI Text Detection Pile",
    description:
      "Balanced AI vs human essay corpus from HuggingFace artem9k/ai-text-detection-pile (MIT license). 750 human essays + 750 AI-generated essays (GPT-2, GPT-3, ChatGPT, GPT-J). English, domain=essay. Used for cross-model detection calibration.",
    version: "2026.07.0",
    language: ["en"],
    targetSize: 1500,
  },
  {
    corpusId: "S-007",
    name: "Corpus Multilingue Cross-Domain",
    description:
      "Multilingual cross-domain corpus combining ag_news (journalistic), wikitext-103 (encyclopedic), and artem9k human essays with AI-generated essay counterparts. Inspired by MULTITuDE (Macko et al., EMNLP 2023). 3 domains (essay, journalistic, academic), EN language, balanced human/AI.",
    version: "2026.07.0",
    language: ["en"],
    targetSize: 1300,
  },
  {
    corpusId: "S-008",
    name: "Corpus MULTITuDE Multilingue",
    description:
      "Multilingual AI-text detection corpus inspired by MULTITuDE (Macko et al., EMNLP 2023). 3 languages (FR, EN, AR), journalistic+essay domains. FR: Aya-23/Command-R-Plus rewrites. EN: artem9k AI essays. AR: news + LLM inference. Balanced human/AI per language.",
    version: "2026.07.0",
    language: ["fr", "en", "ar"],
    targetSize: 1030,
  },
];

// ---------------------------------------------------------------------------
// 4. Helper: validateEntry
// ---------------------------------------------------------------------------

const VALID_DOMAINS = new Set<string>([
  "academic",
  "journalistic",
  "technical",
  "creative",
  "conversational",
  "essay",
]);

const VALID_SOURCES = new Set<string>(["human", "ai", "humanized"]);

const VALID_LANGUAGES = new Set<string>(["fr", "en", "ar"]);

const VALID_LLM_MODELS = new Set<string>(["gpt-5", "claude", "gemini", "mistral"]);

const VALID_HUMANIZERS = new Set<string>(["quillbot", "undetectable-ai"]);

const VALID_QUALITY_FLAGS = new Set<string>(["verified", "estimated", "synthetic"]);

/**
 * Validate a CorpusEntry. Returns an array of error strings.
 * An empty array means the entry is valid.
 */
export function validateEntry(entry: unknown): string[] {
  const errors: string[] = [];

  if (entry === null || typeof entry !== "object" || Array.isArray(entry)) {
    return ["Entry must be a non-null object"];
  }

  const e = entry as Record<string, unknown>;

  // --- id ---
  if (typeof e.id !== "string" || e.id.trim().length === 0) {
    errors.push("id must be a non-empty string");
  }

  // --- corpusId ---
  if (typeof e.corpusId !== "string" || e.corpusId.trim().length === 0) {
    errors.push("corpusId must be a non-empty string");
  }

  // --- source ---
  if (typeof e.source !== "string" || !VALID_SOURCES.has(e.source)) {
    errors.push(`source must be one of: ${[...VALID_SOURCES].join(", ")}`);
  }

  // --- domain ---
  if (typeof e.domain !== "string" || !VALID_DOMAINS.has(e.domain)) {
    errors.push(`domain must be one of: ${[...VALID_DOMAINS].join(", ")}`);
  }

  // --- language ---
  if (typeof e.language !== "string" || !VALID_LANGUAGES.has(e.language)) {
    errors.push(`language must be one of: ${[...VALID_LANGUAGES].join(", ")}`);
  }

  // --- llmModel (optional) ---
  if (e.llmModel !== undefined && e.llmModel !== null) {
    if (typeof e.llmModel !== "string" || !VALID_LLM_MODELS.has(e.llmModel)) {
      errors.push(`llmModel must be one of: ${[...VALID_LLM_MODELS].join(", ")}, or null`);
    }
  }

  // --- humanizer (optional) ---
  if (e.humanizer !== undefined && e.humanizer !== null) {
    if (typeof e.humanizer !== "string" || !VALID_HUMANIZERS.has(e.humanizer)) {
      errors.push(`humanizer must be one of: ${[...VALID_HUMANIZERS].join(", ")}, or null`);
    }
  }

  // --- text ---
  if (typeof e.text !== "string" || e.text.trim().length === 0) {
    errors.push("text must be a non-empty string");
  }

  // --- metadata ---
  if (typeof e.metadata !== "object" || e.metadata === null || Array.isArray(e.metadata)) {
    errors.push("metadata must be a non-null object");
  } else {
    const m = e.metadata as Record<string, unknown>;

    if (typeof m.wordCount !== "number" || m.wordCount < 0) {
      errors.push("metadata.wordCount must be a non-negative number");
    }
    if (typeof m.sentenceCount !== "number" || m.sentenceCount < 0) {
      errors.push("metadata.sentenceCount must be a non-negative number");
    }
    if (typeof m.charCount !== "number" || m.charCount < 0) {
      errors.push("metadata.charCount must be a non-negative number");
    }
    if (typeof m.collectedAt !== "string" || isNaN(Date.parse(m.collectedAt))) {
      errors.push("metadata.collectedAt must be a valid ISO 8601 date string");
    }
    if (typeof m.collectedBy !== "string" || m.collectedBy.trim().length === 0) {
      errors.push("metadata.collectedBy must be a non-empty string");
    }
    if (m.sourceUrl !== undefined && typeof m.sourceUrl !== "string") {
      errors.push("metadata.sourceUrl must be a string if provided");
    }
    if (typeof m.qualityFlag !== "string" || !VALID_QUALITY_FLAGS.has(m.qualityFlag)) {
      errors.push(`metadata.qualityFlag must be one of: ${[...VALID_QUALITY_FLAGS].join(", ")}`);
    }
  }

  return errors;
}

// ---------------------------------------------------------------------------
// 5. Helper: computeChecksum
// ---------------------------------------------------------------------------

/**
 * Compute a deterministic SHA-256 hex digest from an array of CorpusEntry objects.
 * Entries are sorted by `id` before hashing to ensure stable output regardless
 * of insertion order.
 */
export function computeChecksum(entries: CorpusEntry[]): string {
  // Sort by id for deterministic ordering
  const sorted = [...entries].sort((a, b) => a.id.localeCompare(b.id));
  const json = JSON.stringify(sorted);
  return createHash("sha256").update(json, "utf-8").digest("hex");
}

// ---------------------------------------------------------------------------
// 6. Helper: computeManifest
// ---------------------------------------------------------------------------

/**
 * Build a full CorpusManifest from a set of entries and a corpus definition.
 */
export function computeManifest(
  entries: CorpusEntry[],
  definition: (typeof CORPUS_DEFINITIONS)[number],
): CorpusManifest {
  const wordCounts = entries.map((e) => e.metadata.wordCount);
  const sentenceCounts = entries.map((e) => e.metadata.sentenceCount);

  const totalWords = wordCounts.reduce((s, n) => s + n, 0);
  const avgWordCount = entries.length > 0 ? totalWords / entries.length : 0;
  const minWordCount = entries.length > 0 ? Math.min(...wordCounts) : 0;
  const maxWordCount = entries.length > 0 ? Math.max(...wordCounts) : 0;
  const totalSentences = sentenceCounts.reduce((s, n) => s + n, 0);
  const avgSentenceCount = entries.length > 0 ? totalSentences / entries.length : 0;

  // Source distribution
  const sourceDistribution: Record<string, number> = {};
  for (const e of entries) {
    sourceDistribution[e.source] = (sourceDistribution[e.source] ?? 0) + 1;
  }

  // Domain distribution
  const domainDistribution: Record<string, number> = {};
  for (const e of entries) {
    domainDistribution[e.domain] = (domainDistribution[e.domain] ?? 0) + 1;
  }

  return {
    corpusId: definition.corpusId,
    name: definition.name,
    description: definition.description,
    version: definition.version,
    language: definition.language,
    targetSize: definition.targetSize,
    currentSize: entries.length,
    checksum: computeChecksum(entries),
    stats: {
      totalWords,
      avgWordCount: Math.round(avgWordCount * 100) / 100,
      minWordCount,
      maxWordCount,
      avgSentenceCount: Math.round(avgSentenceCount * 100) / 100,
      sourceDistribution,
      domainDistribution,
    },
    lastUpdated: new Date().toISOString(),
  };
}