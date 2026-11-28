/**
 * Language Detection — Centralized utility for UnRobot.
 *
 * Detects FR / EN / AR from text content using word frequency analysis.
 * Used by all analysis modules to select language-specific patterns.
 *
 * Sprint N — Arabic Support.
 */

// ── Character ranges ────────────────────────────────────────────────

const ARABIC_RANGE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g;

// ── Function word sets ──────────────────────────────────────────────

const FR_FUNCTION_WORDS = new Set([
  "le", "la", "les", "de", "des", "un", "une", "et", "à", "en",
  "que", "qui", "dans", "pour", "est", "ce", "il", "elle", "ne", "pas",
  "se", "son", "sa", "ses", "au", "aux", "du", "par", "sur", "avec",
  "tout", "plus", "peut", "entre", "aussi", "comme", "mais", "ou",
]);

const EN_FUNCTION_WORDS = new Set([
  "the", "of", "and", "to", "in", "is", "a", "it", "that", "this",
  "for", "on", "with", "as", "be", "are", "was", "were", "not", "but",
  "at", "by", "from", "or", "an", "has", "have", "had", "they", "we",
]);

const AR_FUNCTION_WORDS = new Set([
  "في", "من", "على", "إلى", "عن", "مع", "أن", "التي", "الذي", "هذا",
  "هذه", "كان", "ليس", "هل", "لا", "ما", "بعد", "بين", "عند", "كل",
  "بعض", "أي", "قد", "أو", "و", "ثم", "لكن", "حتى", "إذا", "أنه",
  "التي", "الذين", "التي", "هو", "هي", "نحن", "أنا", "هم", "كنت",
  "ذلك", "هناك", "أكثر", "أول", "آخر", "عبر", "ضمن", "نحو", "خلال",
]);

// ── Word extraction (language-agnostic) ─────────────────────────────

const LATIN_WORD_RE = /\b[\wàâäéèêëîïôöùûüçÀÂÄÉÈÊËÎÏÔÖÙÛÜÇ]+\b/gi;
const AR_WORD_RE = /[\u0621-\u064A\u0671-\u06D3]+/g;

function extractLatinWords(text: string): string[] {
  return text.toLowerCase().match(LATIN_WORD_RE) || [];
}

function extractArabicWords(text: string): string[] {
  return text.match(AR_WORD_RE) || [];
}

// ── Public API ───────────────────────────────────────────────────────

export type DetectedLanguage = "fr" | "en" | "ar" | "mixed";

export interface LanguageDetection {
  language: DetectedLanguage;
  confidence: number; // 0-1
  frScore: number;
  enScore: number;
  arScore: number;
}

/**
 * Detect the dominant language of a text.
 * Returns 'mixed' if no language clearly dominates (confidence < 0.5).
 */
export function detectLanguage(text: string): LanguageDetection {
  const latinWords = extractLatinWords(text);
  const arabicWords = extractArabicWords(text);

  const totalWords = latinWords.length + arabicWords.length;
  if (totalWords === 0) {
    return { language: "en", confidence: 0, frScore: 0, enScore: 0, arScore: 0 };
  }

  // Count function word matches
  let frHits = 0;
  for (const w of latinWords) {
    if (FR_FUNCTION_WORDS.has(w)) frHits++;
  }

  let enHits = 0;
  for (const w of latinWords) {
    if (EN_FUNCTION_WORDS.has(w)) enHits++;
  }

  let arHits = 0;
  for (const w of arabicWords) {
    if (AR_FUNCTION_WORDS.has(w)) arHits++;
  }

  // Normalize by total words in each script
  const frScore = latinWords.length > 0 ? frHits / latinWords.length : 0;
  const enScore = latinWords.length > 0 ? enHits / latinWords.length : 0;
  const arScore = arabicWords.length > 0 ? arHits / arabicWords.length : 0;

  // Weight by script proportion
  const arProportion = arabicWords.length / totalWords;
  const latinProportion = latinWords.length / totalWords;

  const frWeighted = frScore * latinProportion;
  const enWeighted = enScore * latinProportion;
  const arWeighted = arScore * arProportion;

  // Determine language
  const maxWeighted = Math.max(frWeighted, enWeighted, arWeighted);
  const total = frWeighted + enWeighted + arWeighted;
  const confidence = total > 0 ? maxWeighted / total : 0;

  let language: DetectedLanguage;

  // If Arabic script is dominant (>30% of words are Arabic)
  if (arProportion > 0.3 && arWeighted >= frWeighted && arWeighted >= enWeighted) {
    language = "ar";
  }
  // Check if FR+EN are mixed (both have significant presence)
  else if (latinProportion > 0.3) {
    const frEnRatio = frScore > 0 && enScore > 0
      ? Math.min(frScore, enScore) / Math.max(frScore, enScore)
      : 0;
    if (frEnRatio > 0.6) {
      language = "mixed"; // FR/EN mixed
    } else {
      language = frScore > enScore ? "fr" : "en";
    }
  }
  // Arabic is present but not dominant — could be mixed AR+something
  else if (arProportion > 0.1) {
    language = "ar";
  }
  else {
    language = frWeighted >= enWeighted ? "fr" : "en";
  }

  return { language, confidence, frScore, enScore, arScore };
}

/**
 * Quick language detection for modules that only need FR vs EN vs AR.
 * Returns the most likely language code.
 */
export function quickDetect(text: string): "fr" | "en" | "ar" {
  const detected = detectLanguage(text).language;
  return detected === "mixed" ? "fr" : detected;
}

/**
 * Check if text is primarily Arabic (>30% Arabic script characters).
 */
export function isArabicText(text: string): boolean {
  const arabicChars = (text.match(ARABIC_RANGE) || []).length;
  const totalChars = text.replace(/\s/g, "").length;
  return totalChars > 0 ? (arabicChars / totalChars) > 0.3 : false;
}