/**
 * Style Transfer Foundation — analyses the stylistic distance between a text
 * and a target AdvancedFingerprint, then produces SUGGESTIONS (not rewrites)
 * to close the gap.
 *
 * This is a FOUNDATION module: it analyses and suggests but does NOT modify
 * the original text.
 */
import { splitSentences } from "./utils";
import {
  computeAdvancedFingerprint,
  type AdvancedFingerprint,
} from "./advancedFingerprint";

// ── Public types ──────────────────────────────────────────────────────────

export interface StyleTransferOptions {
  targetFingerprint: AdvancedFingerprint;
  /** 0–100 — controls how many suggestions are produced. */
  intensity: number;
  /** Always true — meaning is preserved; suggestions are non-destructive. */
  preserveMeaning: boolean;
}

export interface StyleTransferSuggestion {
  type:
    | "sentence_reorder"
    | "connector_add"
    | "connector_remove"
    | "punctuation_adjust"
    | "word_substitute";
  /** Sentence index in the original text. */
  location: number;
  original: string;
  suggestion: string;
  rationale: string;
}

export interface StyleTransferResult {
  originalText: string;
  suggestions: StyleTransferSuggestion[];
  /** 0–100, lower = closer to target fingerprint. */
  estimatedStyleDistance: number;
}

// ── Distance helpers ──────────────────────────────────────────────────────

/**
 * Extract a flat numeric vector from an AdvancedFingerprint for distance
 * computation. Weights each sub-profile equally.
 */
function fingerprintToVector(fp: AdvancedFingerprint): number[] {
  return [
    // Core dimensions (normalised to comparable scales)
    fp.sentenceLength / 40, // typical avg sentence ~15–25 words
    fp.vocabularyDensity, // 0–1 TTR
    fp.connectorRate * 100, // small value, scale up
    fp.repetitionRate, // 0–1
    fp.complexity / 10, // avg word length ~4–6
    fp.personalMarkers * 10, // small value, scale up
    // Punctuation profile (already per-100-words)
    fp.punctuationProfile.periods,
    fp.punctuationProfile.commas,
    fp.punctuationProfile.semicolons,
    fp.punctuationProfile.colons,
    fp.punctuationProfile.questions,
    fp.punctuationProfile.exclamations,
    fp.punctuationProfile.emDashes,
    // Syntax profile (ratios 0–1)
    fp.syntaxProfile.subjectFirst,
    fp.syntaxProfile.adverbFirst,
    fp.syntaxProfile.conjunctionFirst,
    fp.syntaxProfile.prepositionFirst,
    fp.syntaxProfile.otherStart,
    // Rhythm profile
    fp.rhythmProfile.avgSentenceCV,
    fp.rhythmProfile.sentenceLengthStdDev / 10, // typical std-dev ~3–8
    fp.rhythmProfile.alternatingRatio,
    // Lexical profile
    fp.lexicalProfile.hapaxLegomena,
    fp.lexicalProfile.disLegomena,
    fp.lexicalProfile.avgWordLength / 10,
    fp.lexicalProfile.functionWordRatio,
  ];
}

/**
 * Normalised Euclidean distance between two fingerprint vectors,
 * mapped to 0–100.
 */
function euclideanStyleDistance(a: AdvancedFingerprint, b: AdvancedFingerprint): number {
  const va = fingerprintToVector(a);
  const vb = fingerprintToVector(b);
  let sumSq = 0;
  for (let i = 0; i < va.length; i++) {
    sumSq += (va[i] - vb[i]) ** 2;
  }
  const raw = Math.sqrt(sumSq);
  // Clamp to 0–100 range. Theoretical max ≈ 25 in the vector space;
  // we scale linearly.
  return Math.min(100, Math.round((raw / 15) * 100));
}

// ── Suggestion generators ─────────────────────────────────────────────────

function suggestSentenceReorder(
  sentences: string[],
  intensityFactor: number
): StyleTransferSuggestion[] {
  const suggestions: StyleTransferSuggestion[] = [];
  // If there are consecutive sentences of very similar length, suggest reordering
  for (let i = 1; i < sentences.length; i++) {
    const lenA = sentences[i - 1].split(/\s+/).length;
    const lenB = sentences[i].split(/\s+/).length;
    if (Math.abs(lenA - lenB) <= 2 && lenA > 5) {
      suggestions.push({
        type: "sentence_reorder",
        location: i,
        original: sentences[i],
        suggestion: sentences[i - 1],
        rationale:
          "Phrases consécutives de longueur similaire — varier l'ordre peut créer un rythme plus naturel.",
      });
    }
    if (suggestions.length >= intensityFactor) break;
  }
  return suggestions;
}

function suggestConnectorAdd(
  sentences: string[],
  currentRate: number,
  targetRate: number,
  intensityFactor: number
): StyleTransferSuggestion[] {
  const suggestions: StyleTransferSuggestion[] = [];
  if (currentRate >= targetRate) return suggestions;
  const gap = targetRate - currentRate;
  const count = Math.min(sentences.length, Math.max(1, Math.ceil(gap * intensityFactor)));

  for (let i = 1; i < sentences.length && suggestions.length < count; i++) {
    const prev = sentences[i - 1].trim();
    const firstWord = sentences[i].trim().match(/^\S+/)?.[0]?.toLowerCase() ?? "";
    // Only suggest if sentence doesn't already start with a connector
    if (
      !["cependant", "cependant,", "en", "par", "however", "moreover", "but", "and", "donc"].includes(firstWord)
    ) {
      suggestions.push({
        type: "connector_add",
        location: i,
        original: sentences[i],
        suggestion: `Cependant, ${sentences[i].trim()}`,
        rationale:
          "Le taux de connecteurs est inférieur à la cible — ajouter des transitions renforce la cohésion.",
      });
    }
  }
  return suggestions;
}

function suggestConnectorRemove(
  sentences: string[],
  text: string,
  currentRate: number,
  targetRate: number,
  intensityFactor: number
): StyleTransferSuggestion[] {
  const suggestions: StyleTransferSuggestion[] = [];
  if (currentRate <= targetRate) return suggestions;

  const connectorPatterns = [
    /\bEn outre,\s*/gi,
    /\bIl convient de noter que\s*/gi,
    /\bPar conséquent,\s*/gi,
    /\bDe plus,\s*/gi,
    /\bPar ailleurs,\s*/gi,
    /\bFurthermore,\s*/gi,
    /\bMoreover,\s*/gi,
    /\bIn addition,\s*/gi,
  ];

  const count = Math.max(1, Math.ceil(intensityFactor));

  for (let si = 0; si < sentences.length && suggestions.length < count; si++) {
    for (const re of connectorPatterns) {
      const match = sentences[si].match(re);
      if (match) {
        suggestions.push({
          type: "connector_remove",
          location: si,
          original: sentences[si],
          suggestion: sentences[si].replace(re, ""),
          rationale:
            "Taux de connecteurs supérieur à la cible — certains connecteurs lourds peuvent être allégés.",
        });
        break;
      }
    }
  }
  return suggestions;
}

function suggestPunctuationAdjust(
  sentences: string[],
  current: AdvancedFingerprint,
  target: AdvancedFingerprint,
  intensityFactor: number
): StyleTransferSuggestion[] {
  const suggestions: StyleTransferSuggestion[] = [];
  const cp = current.punctuationProfile;
  const tp = target.punctuationProfile;
  const count = Math.max(1, Math.ceil(intensityFactor));

  // Check commas: if current has too few, suggest adding
  if (cp.commas < tp.commas - 1) {
    for (let i = 0; i < sentences.length && suggestions.length < count; i++) {
      const words = sentences[i].trim().split(/\s+/);
      if (words.length > 10 && !sentences[i].includes(",")) {
        const mid = Math.floor(words.length / 2);
        const before = words.slice(0, mid).join(" ");
        const after = words.slice(mid).join(" ");
        suggestions.push({
          type: "punctuation_adjust",
          location: i,
          original: sentences[i],
          suggestion: `${before}, ${after}`,
          rationale:
            "Le profil de ponctuation cible utilise davantage de virgules — ajouter une virgule médiane.",
        });
      }
    }
  }

  // Check if target has more semicolons
  if (cp.semicolons < tp.semicolons - 0.3) {
    for (let i = 0; i < sentences.length && suggestions.length < count; i++) {
      const s = sentences[i].trim();
      // If a sentence has a conjunction like "mais" or "but" in the middle
      if (/,\s*(mais|but|cependant|however)\s+/i.test(s) && !s.includes(";")) {
        suggestions.push({
          type: "punctuation_adjust",
          location: i,
          original: s,
          suggestion: s.replace(/,\s*(mais|but|cependant|however)\s+/i, "; $1 "),
          rationale:
            "Le profil cible utilise des points-virgules — remplacer une virgule par un point-virgule.",
        });
      }
    }
  }

  return suggestions;
}

function suggestWordSubstitute(
  sentences: string[],
  current: AdvancedFingerprint,
  target: AdvancedFingerprint,
  intensityFactor: number
): StyleTransferSuggestion[] {
  const suggestions: StyleTransferSuggestion[] = [];
  const count = Math.max(1, Math.ceil(intensityFactor));

  // If target has lower function word ratio, suggest replacing some with content words
  if (current.lexicalProfile.functionWordRatio > target.lexicalProfile.functionWordRatio + 0.05) {
    for (let i = 0; i < sentences.length && suggestions.length < count; i++) {
      const s = sentences[i].trim();
      // Look for "il est important de" / "it is important to" patterns
      const impMatch = s.match(
        /\b(il est important de|il convient de|it is important to)\b/i
      );
      if (impMatch) {
        suggestions.push({
          type: "word_substitute",
          location: i,
          original: s,
          suggestion: s.replace(
            /\b(il est important de|il convient de|it is important to)\s+/i,
            ""
          ),
          rationale:
            "Réduction du ratio de mots-outils — les formules impersonnelles allongent le texte sans ajouter de sens.",
        });
      }
    }
  }

  // If target has longer average word length, suggest richer vocabulary
  if (current.lexicalProfile.avgWordLength < target.lexicalProfile.avgWordLength - 0.5) {
    for (let i = 0; i < sentences.length && suggestions.length < count; i++) {
      const s = sentences[i].trim();
      const veryMatch = s.match(/\b(très|very)\b/i);
      if (veryMatch) {
        const replacement = veryMatch[1].toLowerCase() === "très" ? "extrêmement" : "extremely";
        suggestions.push({
          type: "word_substitute",
          location: i,
          original: s,
          suggestion: s.replace(/\b(très|very)\b/i, replacement),
          rationale:
            "Enrichissement lexical — le profil cible utilise des mots plus longs et précis.",
        });
      }
    }
  }

  return suggestions;
}

// ── Main API ──────────────────────────────────────────────────────────────

/**
 * Analyse the stylistic distance between `text` and a target fingerprint,
 * and generate SUGGESTIONS to close the gap.
 *
 * This is a FOUNDATION — it does NOT rewrite the text. It analyses and
 * produces actionable suggestions.
 */
export function analyzeStyleTransfer(
  text: string,
  options: StyleTransferOptions
): StyleTransferResult {
  const { targetFingerprint, intensity, preserveMeaning } = options;

  // Compute current fingerprint
  const currentFingerprint = computeAdvancedFingerprint(text);

  // Compute distance
  const estimatedStyleDistance = euclideanStyleDistance(
    currentFingerprint,
    targetFingerprint
  );

  // If text matches target perfectly, no suggestions needed
  if (estimatedStyleDistance === 0) {
    return { originalText: text, suggestions: [], estimatedStyleDistance: 0 };
  }

  const sentences = splitSentences(text);
  if (sentences.length === 0) {
    return { originalText: text, suggestions: [], estimatedStyleDistance };
  }

  // Intensity factor: controls how many suggestions to generate (1–5)
  const intensityFactor = Math.max(1, Math.round((intensity / 100) * 5));

  const suggestions: StyleTransferSuggestion[] = [];

  // ── Rhythm: suggest sentence reorder if CV is too low ────────────────
  if (
    currentFingerprint.rhythmProfile.avgSentenceCV <
    targetFingerprint.rhythmProfile.avgSentenceCV - 0.05
  ) {
    suggestions.push(
      ...suggestSentenceReorder(sentences, intensityFactor)
    );
  }

  // ── Connectors ──────────────────────────────────────────────────────
  if (currentFingerprint.connectorRate < targetFingerprint.connectorRate) {
    suggestions.push(
      ...suggestConnectorAdd(
        sentences,
        currentFingerprint.connectorRate,
        targetFingerprint.connectorRate,
        intensityFactor
      )
    );
  } else if (currentFingerprint.connectorRate > targetFingerprint.connectorRate) {
    suggestions.push(
      ...suggestConnectorRemove(
        sentences,
        text,
        currentFingerprint.connectorRate,
        targetFingerprint.connectorRate,
        intensityFactor
      )
    );
  }

  // ── Punctuation ─────────────────────────────────────────────────────
  suggestions.push(
    ...suggestPunctuationAdjust(
      sentences,
      currentFingerprint,
      targetFingerprint,
      intensityFactor
    )
  );

  // ── Lexical / word substitution ─────────────────────────────────────
  suggestions.push(
    ...suggestWordSubstitute(
      sentences,
      currentFingerprint,
      targetFingerprint,
      intensityFactor
    )
  );

  // De-duplicate by location+type
  const seen = new Set<string>();
  const uniqueSuggestions = suggestions.filter((s) => {
    const key = `${s.type}:${s.location}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return {
    originalText: text,
    suggestions: uniqueSuggestions,
    estimatedStyleDistance,
  };
}