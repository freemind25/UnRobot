/**
 * UR-V4-1: Advanced Linguistic Fingerprint
 *
 * Goes beyond basic detection to build a comprehensive writer signature.
 * The fingerprint captures stable linguistic features that are difficult
 * to forge, enabling authorship verification.
 *
 * NOTE: This is a NEW V4 module. The existing advancedFingerprint.ts
 * (V1) is preserved for backward compatibility. This module provides
 * a richer 5-category fingerprint structure.
 */

import { splitSentences } from "./utils";

// ── Public types ──────────────────────────────────────────────────────────

export interface AdvancedFingerprint {
  // Existing basic metrics (from StyleFingerprint)
  basic: {
    avgSentenceLength: number;
    vocabularyDensity: number;
    connectorRate: number;
    repetitionRate: number;
    complexity: number;
    personalMarkers: number;
  };

  // NEW: Syntactic preferences
  syntax: {
    subjectFirstRate: number;
    adverbFirstRate: number;
    prepositionalStartRate: number;
    subordinateRate: number;
    interrogativeRate: number;
    imperativeRate: number;
  };

  // NEW: Rhythmic profile
  rhythm: {
    sentenceLengthCV: number;
    punctuationPer100Words: number;
    avgClauseCount: number;
    shortSentenceRate: number;
    longSentenceRate: number;
  };

  // NEW: Lexical signature
  lexical: {
    hapaxLegomenaRate: number;
    functionalWordRate: number;
    abstractWordRate: number;
    avgWordLength: number;
    typeTokenRatio: number;
  };

  // NEW: Stylistic markers
  stylistic: {
    firstPersonRate: number;
    passiveRate: number;
    nominalizationRate: number;
    hedgingRate: number;
    exclamationRate: number;
  };
}

export interface FingerprintComparison {
  similarity: number;
  differences: Array<{
    feature: string;
    value1: number;
    value2: number;
    delta: number;
    significance: "low" | "medium" | "high";
  }>;
  verdict: "same_author" | "likely_same" | "uncertain" | "likely_different" | "different_author";
  confidence: number;
}

// ── Helpers ───────────────────────────────────────────────────────────────

const round = (n: number, d = 2) =>
  Math.round(n * 10 ** d) / 10 ** d;

/** Extract word tokens (FR + EN aware). */
function extractWords(text: string): string[] {
  return (
    text.toLowerCase().match(/\b[\wàâäéèêëîïôöùûüç']+\b/gi) || []
  );
}

/** Count regex matches in text. */
function countMatches(text: string, re: RegExp): number {
  return (text.match(re) || []).length;
}

// ── Word lists ────────────────────────────────────────────────────────────

const ADVERBS = new Set([
  "aussi", "alors", "ensuite", "puis", "d'abord", "peut-être", "souvent",
  "toujours", "jamais", "bien", "mal", "vite", "lentement", "encore",
  "déjà", "bientôt", "hier", "aujourd'hui", "demain", "ici", "là",
  "partout", "ailleurs", "dedans", "dehors", "avant", "après", "tôt",
  "tard", "seulement", "juste", "presque", "environ", "complètement",
  "vraiment", "fortement", "peu", "beaucoup", "très", "trop",
  "also", "then", "next", "first", "last", "often", "always", "never",
  "well", "badly", "quickly", "slowly", "still", "already", "soon",
  "yesterday", "today", "tomorrow", "here", "there", "everywhere",
  "elsewhere", "inside", "outside", "before", "after", "early", "late",
  "only", "just", "almost", "completely", "really", "strongly", "hardly",
  "very", "too", "not",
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

const SUBORDINATE_CONJUNCTIONS = new Set([
  "que", "quand", "lorsque", "puisque", "parce", "comme", "si", "quoique",
  "bien", "bien que", "encore que", "pour que", "afin que", "sans que",
  "à condition que", "pourvu que", "until", "while", "because", "since",
  "although", "though", "whereas", "whenever", "wherever", "unless",
  "if", "whether", "before", "after", "once", "so that", "in order that",
]);

const FUNCTION_WORDS = new Set([
  "le", "la", "les", "de", "du", "des", "un", "une", "et", "est", "en",
  "que", "qui", "dans", "pour", "au", "aux", "ce", "se", "ne", "pas",
  "plus", "par", "sur", "sont", "avec", "cette", "tout", "mais", "ou",
  "ont", "été", "peut",
  "the", "a", "an", "and", "or", "but", "not", "is", "are", "was",
  "were", "be", "been", "being", "have", "has", "had", "do", "does",
  "did", "will", "would", "shall", "should", "may", "might", "must",
  "can", "could", "of", "in", "to", "for", "with", "on", "at", "by",
  "from", "up", "about", "into", "through", "during", "before", "after",
  "above", "below", "between", "out", "off", "over", "under", "again",
  "further", "then", "once", "here", "there", "when", "where", "why",
  "how", "all", "each", "every", "both", "few", "more", "most", "other",
  "some", "such", "no", "nor", "only", "own", "same", "so", "than",
  "too", "very", "just", "because", "as", "until", "while",
  "it", "its", "he", "she", "they", "them", "his", "her", "their",
  "this", "that", "these", "those", "which", "who", "whom", "what",
  "i", "me", "my", "we", "us", "our", "you", "your",
]);

const ABSTRACT_WORDS = new Set([
  "concepts", "idées", "principes", "valeurs", "théorie", "abstraction",
  "notion", "philosophie", "pensée", "conscience", "liberté", "justice",
  "vérité", "beauté", "amour", "bonheur", "tristesse", "espoir", "peur",
  "concepts", "ideas", "principles", "values", "theory", "abstraction",
  "notion", "philosophy", "thought", "consciousness", "freedom", "justice",
  "truth", "beauty", "love", "happiness", "sadness", "hope", "fear",
  "concept", "idea", "principle", "value", "notion", "belief",
  "croyance", "sagesse", "sagesse", "sagesse",
]);

const FIRST_PERSON_PRONOUNS_FR = new Set([
  "je", "j'", "moi", "mon", "ma", "mes", "nous", "notre", "nos",
]);
const FIRST_PERSON_PRONOUNS_EN = new Set([
  "i", "me", "my", "mine", "myself", "we", "us", "our", "ours", "ourselves",
]);

const HEDGING_WORDS_FR = [
  "peut-être", "probablement", "semble", "il est possible", "il semble que",
  "sans doute", "apparemment", "éventuellement", "en quelque sorte",
  "à titre indicatif",
];
const HEDGING_WORDS_EN = [
  "perhaps", "probably", "seems", "possibly", "it seems", "likely",
  "apparently", "arguably", "arguably", "in some ways", "might be",
  "could be", "may be", "it is possible",
];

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

// ── Sentence start classifier ─────────────────────────────────────────────

function classifySentenceStart(
  word: string
): "subject" | "adverb" | "preposition" | "other" {
  const w = word.toLowerCase().replace(/[''']/g, "");
  if (ADVERBS.has(w)) return "adverb";
  if (PREPOSITIONS.has(w)) return "preposition";
  return "subject"; // default: covers nouns, pronouns, articles, etc.
}

// ── Clause counting ───────────────────────────────────────────────────────

function countClauses(sentence: string): number {
  // Approximate clause count: 1 (main) + subordinate conjunctions + relative clauses
  let clauses = 1;
  const lower = sentence.toLowerCase();
  // Count subordinate conjunctions
  for (const sub of SUBORDINATE_CONJUNCTIONS) {
    const re = new RegExp(`\\b${sub.replace(/\s+/g, "\\s+")}\\b`, "gi");
    const matches = lower.match(re);
    if (matches) clauses += matches.length;
  }
  // Count relative clauses (qui, que, which, who, that as relative)
  const relativeCount = countMatches(
    lower,
    /\b(qui|que|qu'|which|who|whom|that)\b/g
  );
  clauses += relativeCount;
  // Count coordinating conjunctions that join clauses
  const coordCount = countMatches(
    lower,
    /\b(mais|ou|et|donc|or|ni|car|and|but|or|yet|for|so)\b/g
  );
  clauses += Math.max(0, coordCount - 1);
  return clauses;
}

// ── Passive voice detection ───────────────────────────────────────────────

function isPassiveSentence(sentence: string): boolean {
  // French: être + past participle (commonly: est/été/sont/été + é/ée/es/és)
  // English: be + past participle (is/are/was/were/been/being + ed/en)
  const frPassive = /\b(est|sont|été|sera|seront|fut|étaient)\s+\w+(é|ée|es|és)\b/i;
  const enPassive = /\b(is|are|was|were|be|been|being)\s+\w+(ed|en)\b/i;
  return frPassive.test(sentence) || enPassive.test(sentence);
}

// ── Nominalization detection ──────────────────────────────────────────────

const NOMINALIZATION_SUFFIXES_FR = [
  "tion", "sion", "ment", "ité", "age", "ance", "ence", "isme",
  "erie", "esse", "ude", "ture", "ure",
];
const NOMINALIZATION_SUFFIXES_EN = [
  "tion", "sion", "ment", "ness", "ity", "ance", "ence", "ism",
  "ure", "age", "dom", "ship", "hood", "ery",
];

function hasNominalization(word: string): boolean {
  const lower = word.toLowerCase();
  for (const suffix of NOMINALIZATION_SUFFIXES_FR) {
    if (lower.endsWith(suffix) && lower.length > suffix.length + 2) return true;
  }
  for (const suffix of NOMINALIZATION_SUFFIXES_EN) {
    if (lower.endsWith(suffix) && lower.length > suffix.length + 2) return true;
  }
  return false;
}

// ── Core computation ──────────────────────────────────────────────────────

/**
 * Compute an advanced fingerprint for the given text.
 */
export function computeAdvancedFingerprint(text: string): AdvancedFingerprint {
  // ── Tokenisation ─────────────────────────────────────────────────────
  const sentences = splitSentences(text);
  const wordsList = extractWords(text);
  const wc = Math.max(1, wordsList.length);
  const sc = Math.max(1, sentences.length);
  const factor = 100 / wc;

  // ── Word frequency map ───────────────────────────────────────────────
  const wordFreq = new Map<string, number>();
  for (const w of wordsList) {
    wordFreq.set(w, (wordFreq.get(w) || 0) + 1);
  }

  // ── Basic metrics ────────────────────────────────────────────────────
  const sentenceLengths = sentences.map((s) =>
    s.trim().split(/\s+/).filter(Boolean).length
  );
  const avgSentenceLength =
    sentenceLengths.reduce((a, b) => a + b, 0) / sc;

  const uniqueWords = new Set(wordsList).size;
  const vocabularyDensity = uniqueWords / wc;

  const connectorCount = computeConnectorCount(text);
  const connectorRate = connectorCount / wc;

  const hapaxCount = [...wordFreq.values()].filter((v) => v === 1).length;
  const repetitionRate = 1 - hapaxCount / wc;

  const complexity =
    wordsList.reduce((s, w) => s + w.length, 0) / wc;

  const personalPronouns = countMatches(
    text,
    /\b(je|j['']|moi|mon|ma|mes|nous|notre|nos|I|me|my|mine|we|us|our|ours)\b/gi
  );
  const personalMarkers = personalPronouns / sc;

  const basic = {
    avgSentenceLength: round(avgSentenceLength, 1),
    vocabularyDensity: round(vocabularyDensity, 4),
    connectorRate: round(connectorRate, 4),
    repetitionRate: round(Math.max(0, repetitionRate), 4),
    complexity: round(complexity, 2),
    personalMarkers: round(personalMarkers, 4),
  };

  // ── Syntax metrics ───────────────────────────────────────────────────
  let subjectFirst = 0;
  let adverbFirst = 0;
  let prepositionalStart = 0;
  let subordinateCount = 0;
  let interrogativeCount = 0;
  let imperativeCount = 0;

  for (const s of sentences) {
    const trimmed = s.trimStart();
    const m = trimmed.match(/^\S+/);
    if (!m) continue;

    const startType = classifySentenceStart(m[0]);
    if (startType === "subject") subjectFirst++;
    if (startType === "adverb") adverbFirst++;
    if (startType === "preposition") prepositionalStart++;

    // Subordinate clauses
    if (hasSubordinateClause(s)) subordinateCount++;

    // Interrogative
    if (/[?]$/.test(s.trim()) || /^(est-ce|qu'est|what|how|why|when|where|who|is|are|do|does|did|can|could|would|will|should)\b/i.test(trimmed)) {
      interrogativeCount++;
    }

    // Imperative (starts with verb, no subject)
    if (isImperative(trimmed)) imperativeCount++;
  }

  const syntax = {
    subjectFirstRate: round(subjectFirst / sc, 3),
    adverbFirstRate: round(adverbFirst / sc, 3),
    prepositionalStartRate: round(prepositionalStart / sc, 3),
    subordinateRate: round(subordinateCount / sc, 3),
    interrogativeRate: round(interrogativeCount / sc, 3),
    imperativeRate: round(imperativeCount / sc, 3),
  };

  // ── Rhythm metrics ───────────────────────────────────────────────────
  const variance =
    sentenceLengths.reduce((a, b) => a + (b - avgSentenceLength) ** 2, 0) / sc;
  const stdDev = Math.sqrt(variance);
  const cv = avgSentenceLength > 0 ? stdDev / avgSentenceLength : 0;

  const punctuationTotal = countMatches(text, /[.,;:!?—\-()«»"''()]/g);
  const punctuationPer100Words = punctuationTotal * factor;

  const clauseCounts = sentences.map(countClauses);
  const avgClauseCount = clauseCounts.reduce((a, b) => a + b, 0) / sc;

  const shortSentences = sentenceLengths.filter((l) => l < 10).length;
  const longSentences = sentenceLengths.filter((l) => l > 30).length;

  const rhythm = {
    sentenceLengthCV: round(cv, 3),
    punctuationPer100Words: round(punctuationPer100Words, 2),
    avgClauseCount: round(avgClauseCount, 2),
    shortSentenceRate: round(shortSentences / sc, 3),
    longSentenceRate: round(longSentences / sc, 3),
  };

  // ── Lexical metrics ──────────────────────────────────────────────────
  const hapaxLegomenaRate = hapaxCount / wc;

  let functionWordCount = 0;
  for (const w of wordsList) {
    if (FUNCTION_WORDS.has(w.toLowerCase())) functionWordCount++;
  }
  const functionalWordRate = functionWordCount / wc;

  let abstractCount = 0;
  for (const w of wordsList) {
    if (ABSTRACT_WORDS.has(w.toLowerCase())) abstractCount++;
  }
  const abstractWordRate = abstractCount / wc;

  const avgWordLength =
    wordsList.reduce((s, w) => s + w.length, 0) / wc;

  const typeTokenRatio = uniqueWords / wc;

  const lexical = {
    hapaxLegomenaRate: round(hapaxLegomenaRate, 4),
    functionalWordRate: round(functionalWordRate, 4),
    abstractWordRate: round(abstractWordRate, 4),
    avgWordLength: round(avgWordLength, 2),
    typeTokenRatio: round(typeTokenRatio, 4),
  };

  // ── Stylistic metrics ────────────────────────────────────────────────
  let firstPersonSentences = 0;
  let passiveSentences = 0;
  let nominalizationCount = 0;
  let hedgingSentences = 0;
  const exclamationSentences = countMatches(text, /!/g);

  for (const s of sentences) {
    // First person
    const lower = s.toLowerCase();
    let hasFirstPerson = false;
    for (const fp of FIRST_PERSON_PRONOUNS_FR) {
      const re = new RegExp(`\\b${fp.replace("'", "[''']")}\\b`, "gi");
      if (re.test(s)) { hasFirstPerson = true; break; }
    }
    if (!hasFirstPerson) {
      for (const fp of FIRST_PERSON_PRONOUNS_EN) {
        if (new RegExp(`\\b${fp}\\b`, "i").test(s)) { hasFirstPerson = true; break; }
      }
    }
    if (hasFirstPerson) firstPersonSentences++;

    // Passive
    if (isPassiveSentence(s)) passiveSentences++;

    // Nominalizations
    const sWords = extractWords(s);
    for (const w of sWords) {
      if (hasNominalization(w)) nominalizationCount++;
    }

    // Hedging
    let hasHedging = false;
    for (const hw of HEDGING_WORDS_FR) {
      if (lower.includes(hw)) { hasHedging = true; break; }
    }
    if (!hasHedging) {
      for (const hw of HEDGING_WORDS_EN) {
        if (lower.includes(hw)) { hasHedging = true; break; }
      }
    }
    if (hasHedging) hedgingSentences++;
  }

  const stylistic = {
    firstPersonRate: round(firstPersonSentences / sc, 3),
    passiveRate: round(passiveSentences / sc, 3),
    nominalizationRate: round(nominalizationCount / wc, 4),
    hedgingRate: round(hedgingSentences / sc, 3),
    exclamationRate: round(exclamationSentences / sc, 3),
  };

  return { basic, syntax, rhythm, lexical, stylistic };
}

// ── Helper functions ──────────────────────────────────────────────────────

function hasSubordinateClause(sentence: string): boolean {
  const lower = sentence.toLowerCase();
  for (const sub of SUBORDINATE_CONJUNCTIONS) {
    const re = new RegExp(`\\b${sub.replace(/\s+/g, "\\s+")}\\b`, "i");
    if (re.test(lower)) return true;
  }
  // Also check for relative clauses
  if (/\b(qui|que|qu')\b/i.test(lower)) return true;
  if (/\b(which|who|whom|that)\b/i.test(lower)) return true;
  return false;
}

/** Simple imperative detection: starts with a verb-like word, no obvious subject. */
function isImperative(sentence: string): boolean {
  const trimmed = sentence.trim();
  const m = trimmed.match(/^\S+/);
  if (!m) return false;
  const firstWord = m[0].toLowerCase().replace(/[''']/g, "");

  // French imperative verbs (common infinitive forms used as imperative)
  const frImperative = new Set([
    "prends", "prenez", "donne", "donnez", "fais", "faites", "dis", "dites",
    "vais", "allez", "viens", "venez", "regardes", "regardez", "écoute",
    "écoutez", "pense", "pensez", "imagine", "imaginez", "considère",
    "considérez", "note", "notez", "ajoute", "ajoutez", "supprime",
    "supprimez", "crée", "créez", "mets", "mettez", "laisse", "laissez",
    "essaye", "essayez", "lis", "lisez", "écris", "écrivez", "parle",
    "parlez", "rends", "rendez", "sors", "sortez", "cours", "courez",
  ]);

  // English imperative verbs
  const enImperative = new Set([
    "take", "give", "make", "do", "go", "come", "look", "see", "think",
    "consider", "note", "add", "remove", "create", "delete", "put", "let",
    "try", "read", "write", "speak", "tell", "run", "walk", "use", "keep",
    "get", "set", "find", "show", "say", "tell", "ask", "call", "open",
    "close", "start", "stop", "begin", "end", "turn", "move", "change",
    "check", "click", "type", "enter", "follow", "remember", "forget",
    "imagine", "believe", "know", "understand", "learn", "teach",
  ]);

  // Skip if it starts with a pronoun or article (likely not imperative)
  if (
    /^(le|la|les|un|une|des|de|du|ce|cette|ces|mon|ma|mes|ton|ta|tes|son|sa|ses|notre|nos|votre|vos|leur|leurs|je|tu|il|elle|nous|vous|ils|elles|on|the|a|an|my|your|his|her|its|our|their|this|that|these|those|we|they|he|she|i)\b/i.test(
      firstWord
    )
  ) {
    return false;
  }

  return frImperative.has(firstWord) || enImperative.has(firstWord);
}

// ── Feature vector extraction for comparison ──────────────────────────────

/**
 * Extract a flat numeric vector from an AdvancedFingerprint for distance
 * computation. Each category is weighted.
 */
function fingerprintToWeightedVector(
  fp: AdvancedFingerprint
): { values: number[]; weights: number[]; names: string[] } {
  // Category weights
  const WEIGHTS: Record<string, number> = {
    basic: 0.15,
    syntax: 0.25,
    rhythm: 0.20,
    lexical: 0.25,
    stylistic: 0.15,
  };

  const values: number[] = [];
  const weights: number[] = [];
  const names: string[] = [];

  const addCategory = (
    cat: string,
    obj: Record<string, number>,
    weight: number
  ) => {
    const perFeatureWeight = weight / Object.keys(obj).length;
    for (const [key, val] of Object.entries(obj)) {
      values.push(val);
      weights.push(perFeatureWeight);
      names.push(`${cat}.${key}`);
    }
  };

  addCategory("basic", fp.basic as unknown as Record<string, number>, WEIGHTS.basic);
  addCategory("syntax", fp.syntax as unknown as Record<string, number>, WEIGHTS.syntax);
  addCategory("rhythm", fp.rhythm as unknown as Record<string, number>, WEIGHTS.rhythm);
  addCategory("lexical", fp.lexical as unknown as Record<string, number>, WEIGHTS.lexical);
  addCategory("stylistic", fp.stylistic as unknown as Record<string, number>, WEIGHTS.stylistic);

  return { values, weights, names };
}

// ── Comparison ────────────────────────────────────────────────────────────

/**
 * Compare two fingerprints and determine authorship similarity.
 * Deterministic: same inputs always produce same output.
 */
export function compareFingerprints(
  fp1: AdvancedFingerprint,
  fp2: AdvancedFingerprint
): FingerprintComparison {
  const v1 = fingerprintToWeightedVector(fp1);
  const v2 = fingerprintToWeightedVector(fp2);

  let weightedSumSq = 0;
  const differences: FingerprintComparison["differences"] = [];

  for (let i = 0; i < v1.values.length; i++) {
    const delta = v1.values[i] - v2.values[i];
    const weightedDelta = delta * v1.weights[i];
    weightedSumSq += weightedDelta * weightedDelta;

    const absDelta = Math.abs(delta);

    // Determine significance based on feature type
    let significance: "low" | "medium" | "high" = "low";
    if (v1.names[i].includes("Rate") || v1.names[i].includes("Density")) {
      // Ratio features: delta > 0.2 is significant
      if (absDelta > 0.3) significance = "high";
      else if (absDelta > 0.15) significance = "medium";
    } else if (v1.names[i].includes("Length") || v1.names[i].includes("Clause") || v1.names[i].includes("punctuation")) {
      // Absolute features: delta > 2 is significant
      if (absDelta > 3) significance = "high";
      else if (absDelta > 1.5) significance = "medium";
    } else {
      if (absDelta > 0.2) significance = "high";
      else if (absDelta > 0.1) significance = "medium";
    }

    if (absDelta > 0.001) {
      differences.push({
        feature: v1.names[i],
        value1: v1.values[i],
        value2: v2.values[i],
        delta: round(delta, 4),
        significance,
      });
    }
  }

  // Sort differences by absolute delta descending
  differences.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

  const distance = Math.sqrt(weightedSumSq);
  const similarity = Math.min(100, Math.max(0, round(100 * Math.exp(-distance / 50), 2)));

  // Determine verdict
  let verdict: FingerprintComparison["verdict"];
  if (similarity > 85) verdict = "same_author";
  else if (similarity > 70) verdict = "likely_same";
  else if (similarity > 50) verdict = "uncertain";
  else if (similarity > 35) verdict = "likely_different";
  else verdict = "different_author";

  // Confidence based on how many significant differences there are
  const highDiffCount = differences.filter((d) => d.significance === "high").length;
  const mediumDiffCount = differences.filter((d) => d.significance === "medium").length;
  const confidence = Math.max(
    0,
    Math.min(100, round(100 - highDiffCount * 15 - mediumDiffCount * 5, 1))
  );

  return { similarity, differences, verdict, confidence };
}

// ── Stability score ───────────────────────────────────────────────────────

/**
 * Compute a stability score for a fingerprint (how reliable it is).
 * Requires at least 200 words for meaningful results.
 * Returns 0-100 where 100 = highly reliable.
 */
export function fingerprintStability(
  fp: AdvancedFingerprint,
  wordCount: number
): number {
  if (wordCount < 10) return 0;
  if (wordCount < 50) return round((wordCount / 50) * 20, 1);
  if (wordCount < 200) return round(20 + ((wordCount - 50) / 150) * 40, 1);

  // For 200+ words, evaluate the fingerprint's internal consistency
  let stabilityScore = 60; // base for 200 words

  // Bonus for high sentence count (more data = more stable)
  if (fp.rhythm.avgClauseCount > 0.5) stabilityScore += 5;
  if (fp.lexical.typeTokenRatio > 0.5) stabilityScore += 5;
  if (fp.rhythm.sentenceLengthCV > 0.2) stabilityScore += 5; // varied rhythm is more characteristic

  // Bonus for distinctive features
  if (fp.stylistic.firstPersonRate > 0.1) stabilityScore += 5;
  if (fp.syntax.subordinateRate > 0.2) stabilityScore += 5;
  if (fp.lexical.hapaxLegomenaRate > 0.4) stabilityScore += 5;

  // Scale bonus for word count > 200
  const wordBonus = Math.min(10, (wordCount - 200) / 100);
  stabilityScore += wordBonus;

  return round(Math.min(100, stabilityScore), 1);
}