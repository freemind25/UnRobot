/**
 * paraphraseShield.ts — Détection des tentatives de contournement.
 *
 * Inspiré du "Paraphraser Shield" de GPTZero qui détecte les
 * textes paraphrasés ou modifiés pour échapper aux détecteurs.
 *
 * Signaux détectés :
 * 1. Homoglyphes (substitutions de caractères similaires)
 * 2. Insertion de caractères invisibles (zero-width)
 * 3. Perturbation de casse inhabituelle
 * 4. Remplacement de ponctuation par des variantes
 * 5. Patterns de paraphrase automatique (synonymes remplacés)
 */

// ── Types ──────────────────────────────────────────────────────────

export interface ParaphraseShieldResult {
  /** Score de suspicion de paraphrase (0-100) */
  score: number;
  /** true si une tentative de contournement est détectée */
  bypassDetected: boolean;
  /** Signaux individuels */
  signals: BypassSignal[];
}

export interface BypassSignal {
  name: string;
  detected: boolean;
  score: number;
  description: string;
  /** Positions dans le texte (offsets) */
  positions: number[];
}

// ── 1. Homoglyphes ──────────────────────────────────────────────────

/** Paires de caractères visuellement similaires utilisées pour tromper */
const HOMOGLYPH_MAP: Record<string, string> = {
  "а": "a", "е": "e", "о": "o", "р": "p", "с": "c", "у": "y", "х": "x",
  "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ј": "j",
  "Α": "A", "Β": "B", "Ε": "E", "Ζ": "Z", "Η": "H", "Ι": "I",
  "Κ": "K", "Μ": "M", "Ν": "N", "Ο": "O", "Ρ": "P", "Τ": "T",
  "Χ": "X", "ln": "ln",
};

/** Caractères cyrilliques/grecs dans un texte latin = homoglyphes */
function detectHomoglyphs(text: string): BypassSignal {
  const positions: number[] = [];
  let count = 0;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    // Vérifier si c'est un homoglyphe (caractère non-latin qui ressemble à un latin)
    const code = char.charCodeAt(0);
    // Cyrillique bas : 0x0430-0x044F
    // Grec bas : 0x03B1-0x03C9
    if (
      (code >= 0x0430 && code <= 0x044F) ||
      (code >= 0x03B1 && code <= 0x03C9) ||
      (code >= 0x0410 && code <= 0x042F) ||
      (code >= 0x0391 && code <= 0x03A9)
    ) {
      const latinEquivalent = HOMOGLYPH_MAP[char.toLowerCase()];
      if (latinEquivalent) {
        count++;
        positions.push(i);
      }
    }
  }

  // Aussi détecter les substitutions inverses (ex: "rn" → "m", "0" → "o")
  const rnPattern = /rn(?!e)/g;
  let m: RegExpExecArray | null;
  while ((m = rnPattern.exec(text)) !== null) {
    // Seulement si le contexte suggère un "m" (milieu d'un mot)
    const before = text[m.index - 1];
    const after = text[m.index + 2];
    if (before && after && /[a-z]/i.test(before) && /[a-z]/i.test(after)) {
      count++;
      positions.push(m.index);
    }
  }

  const score = Math.min(100, count * 20);
  return {
    name: "homoglyphes",
    detected: count > 0,
    score,
    description: count > 0
      ? `${count} homoglyphe(s) détecté(s) — substitution de caractères visuellement similaires`
      : "Aucun homoglyphe détecté",
    positions,
  };
}

// ── 2. Caractères invisibles ───────────────────────────────────────

/** Caractères zero-width utilisés pour cacher du contenu */
const ZERO_WIDTH_CHARS = /[\u200B\u200C\u200D\u200E\u200F\uFEFF\u2060\u2061\u2062\u2063\u2064]/g;

function detectZeroWidth(text: string): BypassSignal {
  const positions: number[] = [];
  let match: RegExpExecArray | null;
  const regex = new RegExp(ZERO_WIDTH_CHARS.source, "g");
  while ((match = regex.exec(text)) !== null) {
    positions.push(match.index);
  }

  const count = positions.length;
  const score = Math.min(100, count * 15);
  return {
    name: "zero_width_chars",
    detected: count > 0,
    score,
    description: count > 0
      ? `${count} caractère(s) invisible(s) zero-width détecté(s)`
      : "Aucun caractère invisible détecté",
    positions,
  };
}

// ── 3. Perturbation de casse ──────────────────────────────────────

function detectCasePerturbation(text: string): BypassSignal {
  // Compter les changements de casse inattendus au milieu des mots
  const words = text.split(/\s+/);
  let perturbedCount = 0;
  const positions: number[] = [];
  let offset = 0;

  for (const word of words) {
    // Mot avec des majuscules au milieu (pas le premier caractère)
    if (word.length > 3) {
      const inner = word.slice(1);
      const upperCount = (inner.match(/[A-ZÀÂÄÉÈÊËÎÏÔÖÙÛÜÇ]/g) ?? []).length;
      const lowerCount = (inner.match(/[a-zàâäéèêëîïôöùûüç]/g) ?? []).length;

      // Si beaucoup de majuscules au milieu = perturbation
      if (upperCount > 1 && lowerCount > 0 && upperCount / (upperCount + lowerCount) > 0.4) {
        perturbedCount++;
        positions.push(offset);
      }
    }
    offset += word.length + 1;
  }

  const score = Math.min(100, perturbedCount * 12);
  return {
    name: "case_perturbation",
    detected: perturbedCount > 0,
    score,
    description: perturbedCount > 0
      ? `${perturbedCount} mot(s) avec perturbation de casse`
      : "Casse normale",
    positions,
  };
}

// ── 4. Patterns de paraphrase automatique ──────────────────────────

/** Patterns de remplacement typiques des outils de paraphrase */
const PARAPHRASE_PATTERNS = [
  { pattern: /\butilise\b.*?\bau lieu de\b/gi, name: "au_lieu_de" },
  { pattern: /\ben d'autres termes\b/gi, name: "en_d_autres_termes" },
  { pattern: /\bplus précisément\b/gi, name: "plus_precisement" },
  { pattern: /\bil est important de noter\b/gi, name: "il_est_important" },
  { pattern: /\bpar conséquent\b/gi, name: "par_consequent" },
  { pattern: /\bde ce fait\b/gi, name: "de_ce_fait" },
  { pattern: /\bà cet égard\b/gi, name: "a_cet_egard" },
  { pattern: /\bin other words\b/gi, name: "in_other_words" },
  { pattern: /\bit is worth noting\b/gi, name: "worth_noting" },
  { pattern: /\bmoreover\b/gi, name: "moreover" },
  { pattern: /\bfurthermore\b/gi, name: "furthermore" },
  { pattern: /\bconsequently\b/gi, name: "consequently" },
  { pattern: /\bnevertheless\b/gi, name: "nevertheless" },
  { pattern: /\bnonetheless\b/gi, name: "nonetheless" },
  { pattern: /\bparadigme?\b/gi, name: "paradigm" },
];

function detectParaphrasePatterns(text: string): BypassSignal {
  const positions: number[] = [];
  let totalMatches = 0;

  for (const { pattern, name } of PARAPHRASE_PATTERNS) {
    const regex = new RegExp(pattern.source, pattern.flags);
    let m: RegExpExecArray | null;
    while ((m = regex.exec(text)) !== null) {
      totalMatches++;
      positions.push(m.index);
    }
  }

  // Ajuster par la longueur du texte
  const wordCount = text.split(/\s+/).length;
  const normalizedRate = wordCount > 0 ? totalMatches / wordCount * 100 : 0;
  const score = Math.min(100, normalizedRate * 80);

  return {
    name: "paraphrase_patterns",
    detected: normalizedRate > 1, // > 1 paraphrase pattern per 100 words
    score,
    description: totalMatches > 0
      ? `${totalMatches} pattern(s) de paraphrase détecté(s) (${normalizedRate.toFixed(1)}/100 mots)`
      : "Aucun pattern de paraphrase détecté",
    positions,
  };
}

// ── Score composite ────────────────────────────────────────────────

function computeBypassScore(signals: BypassSignal[]): number {
  if (signals.length === 0) return 0;

  // Pondérations : homoglyphes et zero-width sont les plus suspects
  const weights: Record<string, number> = {
    homoglyphes: 0.35,
    zero_width_chars: 0.35,
    case_perturbation: 0.10,
    paraphrase_patterns: 0.20,
  };

  let weightedSum = 0;
  let totalWeight = 0;

  for (const signal of signals) {
    const w = weights[signal.name] ?? 0.1;
    weightedSum += signal.score * w;
    totalWeight += w;
  }

  return totalWeight > 0 ? Math.round(weightedSum / totalWeight) : 0;
}

// ── API publique ────────────────────────────────────────────────────

/**
 * Détecte les tentatives de contournement (Paraphraser Shield).
 *
 * @param text - Texte à analyser
 * @returns ParaphraseShieldResult
 */
export function detectBypassAttempt(text: string): ParaphraseShieldResult {
  const signals: BypassSignal[] = [
    detectHomoglyphs(text),
    detectZeroWidth(text),
    detectCasePerturbation(text),
    detectParaphrasePatterns(text),
  ];

  const score = computeBypassScore(signals);
  const bypassDetected = score >= 30; // Seuil de détection

  return {
    score,
    bypassDetected,
    signals,
  };
}