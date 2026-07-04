/**
 * Advanced Linguistic Fingerprint — extends StyleFingerprint with deeper
 * stylistic dimensions: punctuation profile, syntax profile, rhythm profile,
 * and lexical profile (hapax/dislegomena, function word ratio).
 *
 * 100 % local, pure function, no external dependencies.
 */
import { splitSentences } from "./utils";

// ── Public types ──────────────────────────────────────────────────────────

export interface AdvancedFingerprint {
  // Existing dimensions (from StyleFingerprint)
  sentenceLength: number;
  vocabularyDensity: number;
  connectorRate: number;
  repetitionRate: number;
  complexity: number;
  personalMarkers: number;

  // New advanced dimensions
  punctuationProfile: {
    periods: number;
    commas: number;
    semicolons: number;
    colons: number;
    questions: number;
    exclamations: number;
    emDashes: number;
  };
  syntaxProfile: {
    subjectFirst: number;
    adverbFirst: number;
    conjunctionFirst: number;
    prepositionFirst: number;
    otherStart: number;
  };
  rhythmProfile: {
    avgSentenceCV: number;
    sentenceLengthStdDev: number;
    alternatingRatio: number;
  };
  lexicalProfile: {
    hapaxLegomena: number;
    disLegomena: number;
    avgWordLength: number;
    functionWordRatio: number;
  };
}

// ── Helpers ───────────────────────────────────────────────────────────────

const round = (n: number, d = 2) =>
  Math.round(n * 10 ** d) / 10 ** d;

/** Extract word tokens (FR + EN aware). */
function extractWords(text: string): string[] {
  return text.toLowerCase().match(/\b[\wàâäéèêëîïôöùûüç']+\b/gi) || [];
}

/** Count regex matches in text. */
function countMatches(text: string, re: RegExp): number {
  return (text.match(re) || []).length;
}

// ── Adverb / Conjunction / Preposition lists (from writerProfile.ts) ──────

const ADVERBS = new Set([
  "aussi", "alors", "ensuite", "puis", "d'abord", "peut-être", "souvent", "toujours",
  "jamais", "bien", "mal", "vite", "lentement", "encore", "déjà", "bientôt", "hier",
  "aujourd'hui", "demain", "ici", "là", "partout", "ailleurs", "dedans", "dehors",
  "avant", "après", "tôt", "tard", "seulement", "juste", "presque", "environ",
  "complètement", "vraiment", "fortement", "peu", "beaucoup", "très", "trop",
  "also", "then", "next", "first", "last", "often", "always", "never",
  "well", "badly", "quickly", "slowly", "still", "already", "soon", "yesterday",
  "today", "tomorrow", "here", "there", "everywhere", "elsewhere", "inside",
  "outside", "before", "after", "early", "late", "only", "just", "almost",
  "completely", "really", "strongly", "hardly", "very", "too", "not",
]);

const CONJUNCTIONS = new Set([
  "mais", "ou", "et", "donc", "or", "ni", "car", "que", "quand", "lorsque",
  "puisque", "parce", "comme", "si", "quoique", "bien", "encore", "toutefois",
  "cependant", "néanmoins", "enfin", "sinon", "d'ailleurs", "en effet",
  "and", "but", "or", "nor", "for", "yet", "so", "because", "since",
  "although", "though", "while", "whereas", "if", "unless", "until", "when",
  "whenever", "wherever", "however", "moreover", "furthermore", "nevertheless",
  "nonetheless", "meanwhile", "otherwise", "therefore", "thus", "hence",
]);

const PREPOSITIONS = new Set([
  "à", "au", "aux", "avec", "chez", "dans", "de", "des", "du", "en",
  "entre", "par", "pour", "sans", "sous", "sur", "vers", "contre",
  "depuis", "pendant", "avant", "après", "jusque", "derrière", "devant",
  "dessous", "dessus", "près", "loin",
  "in", "on", "at", "by", "for", "with", "about", "against", "between",
  "through", "during", "before", "after", "above", "below", "from", "up",
  "down", "of", "off", "over", "under", "to", "into", "onto", "upon",
  "within", "without", "along", "among", "around", "behind", "beside",
]);

/** Common French + English function words. */
const FUNCTION_WORDS = new Set([
  // French
  "le", "la", "les", "un", "une", "des", "de", "du", "d'", "au", "aux",
  "et", "ou", "mais", "donc", "or", "ni", "car", "que", "qui", "dont",
  "en", "dans", "sur", "avec", "pour", "par", "est", "sont", "a", "ont",
  "il", "elle", "ils", "elles", "je", "tu", "nous", "vous", "on", "ce",
  "cette", "ces", "mon", "ma", "mes", "ton", "ta", "tes", "son", "sa",
  "ses", "notre", "nos", "votre", "vos", "leur", "leurs", "se", "ne",
  "pas", "plus", "très", "bien", "aussi", "tout", "tous", "toute",
  "peut", "fait", "être", "avoir", "été",
  // English
  "the", "a", "an", "and", "or", "but", "not", "is", "are", "was",
  "were", "be", "been", "being", "have", "has", "had", "do", "does",
  "did", "will", "would", "shall", "should", "may", "might", "must",
  "can", "could", "of", "in", "to", "for", "with", "on", "at", "by",
  "from", "up", "about", "into", "through", "during", "before", "after",
  "above", "below", "between", "out", "off", "over", "under", "again",
  "further", "then", "once", "here", "there", "when", "where", "why",
  "how", "all", "each", "every", "both", "few", "more", "most", "other",
  "some", "such", "no", "nor", "not", "only", "own", "same", "so",
  "than", "too", "very", "just", "because", "as", "until", "while",
  "it", "its", "he", "she", "they", "them", "his", "her", "their",
  "this", "that", "these", "those", "which", "who", "whom", "what",
  "i", "me", "my", "we", "us", "our", "you", "your",
]);

// ── Connector strings (from modStyle.ts) ──────────────────────────────────

const CONNECTOR_STRINGS = [
  "en outre", "il convient de noter que", "cette approche permet de",
  "il est important de souligner", "par conséquent", "en effet", "cependant",
  "de plus", "par ailleurs", "néanmoins", "toutefois", "de surcroît",
  "en conclusion", "however", "moreover", "furthermore", "therefore",
  "consequently", "in conclusion",
];

function computeConnectorCount(text: string): number {
  let count = 0;
  for (const c of CONNECTOR_STRINGS) {
    const re = new RegExp(
      `\\b${c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
      "gi"
    );
    const matches = text.match(re);
    if (matches) count += matches.length;
  }
  return count;
}

// ── Sentence-start classifier (mirrors writerProfile.ts) ──────────────────

function classifySentenceStart(
  word: string
): "subject" | "adverb" | "conjunction" | "preposition" | "other" {
  const w = word.toLowerCase().replace(/[''']/g, "");
  if (ADVERBS.has(w)) return "adverb";
  if (CONJUNCTIONS.has(w)) return "conjunction";
  if (PREPOSITIONS.has(w)) return "preposition";
  return "subject"; // default: covers nouns, pronouns, articles, etc.
}

// ── Core computation ──────────────────────────────────────────────────────

/**
 * Compute an AdvancedFingerprint for the given text.
 * All per-100-words values are normalised accordingly; ratios stay in [0,1].
 */
export function computeAdvancedFingerprint(text: string): AdvancedFingerprint {
  // ── Tokenisation ─────────────────────────────────────────────────────
  const sentences = splitSentences(text);
  const wordsList = extractWords(text);
  const wc = Math.max(1, wordsList.length);
  const sc = Math.max(1, sentences.length);
  const factor = 100 / wc; // per-100-words multiplier

  // ── Word frequency map ───────────────────────────────────────────────
  const wordFreq = new Map<string, number>();
  for (const w of wordsList) {
    wordFreq.set(w, (wordFreq.get(w) || 0) + 1);
  }
  const freqValues = [...wordFreq.values()];

  // ── Hapax / Dislegomena ─────────────────────────────────────────────
  const hapaxCount = freqValues.filter((v) => v === 1).length;
  const disLegomenaCount = freqValues.filter((v) => v === 2).length;

  // ── Function word ratio ──────────────────────────────────────────────
  let functionWordCount = 0;
  for (const w of wordsList) {
    if (FUNCTION_WORDS.has(w.toLowerCase())) functionWordCount++;
  }

  // ── Sentence lengths ────────────────────────────────────────────────
  const sentenceLengths = sentences.map(
    (s) => s.trim().split(/\s+/).filter(Boolean).length
  );
  const avgSentLen = sentenceLengths.reduce((a, b) => a + b, 0) / sc;
  const variance =
    sentenceLengths.reduce((a, b) => a + (b - avgSentLen) ** 2, 0) / sc;
  const stdDev = Math.sqrt(variance);
  const cv = avgSentLen > 0 ? stdDev / avgSentLen : 0; // coefficient of variation

  // ── Alternating ratio: fraction of consecutive sentence-length pairs
  //    where lengths alternate (one longer, one shorter). ──────────────
  let alternatingCount = 0;
  for (let i = 1; i < sentenceLengths.length; i++) {
    const diff = sentenceLengths[i] - sentenceLengths[i - 1];
    if (i >= 2) {
      const prevDiff = sentenceLengths[i - 1] - sentenceLengths[i - 2];
      if (diff * prevDiff < 0) alternatingCount++;
    }
  }
  const alternatingPairs = Math.max(1, sentenceLengths.length - 2);
  const alternatingRatio = alternatingCount / alternatingPairs;

  // ── Punctuation profile (per 100 words) ─────────────────────────────
  const punctuationProfile = {
    periods: round(countMatches(text, /\./g) * factor, 2),
    commas: round(countMatches(text, /,/g) * factor, 2),
    semicolons: round(countMatches(text, /;/g) * factor, 2),
    colons: round(countMatches(text, /:/g) * factor, 2),
    questions: round(countMatches(text, /\?/g) * factor, 2),
    exclamations: round(countMatches(text, /!/g) * factor, 2),
    emDashes: round(countMatches(text, /—/g) * factor, 2),
  };

  // ── Syntax profile (sentence-start ratios) ───────────────────────────
  const counts = { subject: 0, adverb: 0, conjunction: 0, preposition: 0, other: 0 };
  for (const s of sentences) {
    const trimmed = s.trimStart();
    const m = trimmed.match(/^\S+/);
    if (!m) {
      counts.other++;
      continue;
    }
    counts[classifySentenceStart(m[0])]++;
  }
  const syntaxProfile = {
    subjectFirst: round(counts.subject / sc, 3),
    adverbFirst: round(counts.adverb / sc, 3),
    conjunctionFirst: round(counts.conjunction / sc, 3),
    prepositionFirst: round(counts.preposition / sc, 3),
    otherStart: round(counts.other / sc, 3),
  };

  // ── Rhythm profile ──────────────────────────────────────────────────
  const rhythmProfile = {
    avgSentenceCV: round(cv, 3),
    sentenceLengthStdDev: round(stdDev, 2),
    alternatingRatio: round(alternatingRatio, 3),
  };

  // ── Lexical profile ─────────────────────────────────────────────────
  const lexicalProfile = {
    hapaxLegomena: round(hapaxCount / wc, 4),
    disLegomena: round(disLegomenaCount / wc, 4),
    avgWordLength: round(wordsList.reduce((s, w) => s + w.length, 0) / wc, 2),
    functionWordRatio: round(functionWordCount / wc, 4),
  };

  // ── Existing StyleFingerprint dimensions ─────────────────────────────
  const uniqueWords = new Set(wordsList).size;
  const connectorCount = computeConnectorCount(text);
  const personalPronouns = countMatches(
    text,
    /\b(je|nous|notre|nos|mon|ma|mes|moi|I|we|our|my)\b/gi
  );

  return {
    sentenceLength: round(avgSentLen, 1),
    vocabularyDensity: round(uniqueWords / wc, 4),
    connectorRate: round(connectorCount / wc, 4),
    repetitionRate: round(1 - hapaxCount / wc, 4),
    complexity: round(
      wordsList.reduce((s, w) => s + w.length, 0) / wc,
      2
    ),
    personalMarkers: round(personalPronouns / sc, 4),

    punctuationProfile,
    syntaxProfile,
    rhythmProfile,
    lexicalProfile,
  };
}