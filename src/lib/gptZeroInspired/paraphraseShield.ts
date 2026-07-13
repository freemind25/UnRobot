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
 * 6. Anomalie du ratio caractères/mots par phrase
 * 7. Anomalie de ponctuation (diversité réduite)
 * 8. Uniformité des débuts de phrase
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
  // AI-typical buzzwords often introduced during humanization
  { pattern: /\bharnesse?\b/gi, name: "harness" },
  { pattern: /\bleverage\b/gi, name: "leverage" },
  { pattern: /\bfacilitat\w+\b/gi, name: "facilitate" },
  { pattern: /\bcomprehensif\b/gi, name: "comprehensive" },
  { pattern: /\bnuanc\w+\b/gi, name: "nuance" },
  { pattern: /\bdelv\w+\b/gi, name: "delve" },
  { pattern: /\bunderscor\w+\b/gi, name: "underscore" },
  { pattern: /\bpivotal\b/gi, name: "pivotal" },
  { pattern: /\bseamless\w*\b/gi, name: "seamless" },
  { pattern: /\brobuste?\b/gi, name: "robust" },
  { pattern: /\btaillor\w*\b/gi, name: "tailored" },
  { pattern: /\bmultifacett\w*\b/gi, name: "multifaceted" },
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

// ── 5. Structural heuristics (code beats model — inspired by wigolo) ─────

/**
 * Detects systematic synonym replacement by analyzing sentence-level
 * vowel/consonant ratios. Human writing has natural variation;
 * AI humanization tends to produce unnaturally consistent ratios.
 */
function detectStructuralInconsistency(text: string): BypassSignal {
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 10);
  if (sentences.length < 4) return { name: "structural_inconsistency", detected: false, score: 0, description: "Trop court pour l'analyse structurelle", positions: [] };

  const complexities = sentences.map(s => {
    const words = s.trim().split(/\s+/);
    const avgWordLen = words.reduce((sum, w) => sum + w.length, 0) / Math.max(words.length, 1);
    const uniqueRatio = new Set(words.map(w => w.toLowerCase())).size / Math.max(words.length, 1);
    return { avgWordLen, uniqueRatio };
  });

  // AI-humanized text shows abnormally LOW variance in word length
  const avgWordLens = complexities.map(c => c.avgWordLen);
  const mean = avgWordLens.reduce((a, b) => a + b, 0) / avgWordLens.length;
  const variance = avgWordLens.reduce((s, v) => s + (v - mean) ** 2, 0) / avgWordLens.length;
  const stdDev = Math.sqrt(variance);
  const cv = mean > 0 ? stdDev / mean : 0;

  // Natural text CV ~ 0.15-0.35; AI-humanized often < 0.10
  const cvScore = cv < 0.08 ? 80 : cv < 0.12 ? 50 : cv < 0.15 ? 25 : 0;

  const uniqueRatios = complexities.map(c => c.uniqueRatio);
  const urMean = uniqueRatios.reduce((a, b) => a + b, 0) / uniqueRatios.length;
  const urVariance = uniqueRatios.reduce((s, v) => s + (v - urMean) ** 2, 0) / uniqueRatios.length;
  const uniformityScore = urVariance < 0.001 ? 60 : urVariance < 0.003 ? 30 : 0;

  const score = Math.min(100, Math.round(cvScore * 0.6 + uniformityScore * 0.4));
  return {
    name: "structural_inconsistency",
    detected: score >= 25,
    score,
    description: score >= 25
      ? `Variation structurelle anormale (CV=${cv.toFixed(3)}, var.unicite=${urVariance.toFixed(4)})`
      : "Variation structurelle naturelle",
    positions: [],
  };
}

/**
 * Detects voice/tense inconsistency from partial humanization.
 * AI text is uniform; humanization may introduce inconsistencies.
 */
function detectVoiceTenseShift(text: string): BypassSignal {
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 15);
  if (sentences.length < 5) return { name: "voice_tense_shift", detected: false, score: 0, description: "Trop court", positions: [] };

  // Passive construction detection (FR + EN)
  const passivePattern = /\b(est|sont|suis|es|etes|was|were|been|being)\s+(\w+\s+)?(par|by)\b/gi;
  const passivePerSent = sentences.map(s => {
    const matches = s.match(passivePattern);
    return matches ? matches.length / Math.max(s.split(/\s+/).length, 1) : 0;
  });

  const highPassive = passivePerSent.filter(r => r > 0.05).length;
  const ratio = highPassive / passivePerSent.length;
  const mean = passivePerSent.reduce((a, b) => a + b, 0) / passivePerSent.length;
  const variance = passivePerSent.reduce((s, v) => s + (v - mean) ** 2, 0) / passivePerSent.length;

  const score = (ratio > 0.2 && ratio < 0.8 && variance > 0.0005) ? Math.min(100, Math.round(variance * 3000)) : 0;

  return {
    name: "voice_tense_shift",
    detected: score >= 30,
    score,
    description: score >= 30
      ? `Inconsistance voix/temps (${highPassive}/${sentences.length} phrases passives, var=${variance.toFixed(4)})`
      : "Voix/temps coherents",
    positions: [],
  };
}

// ── 6. Anomalie du ratio caractères/mots ─────────────────────────

/**
 * Les outils d'humanisation IA normalisent le texte de façon à créer
 * des ratios caractères/mots anormalement cohérents d'une phrase à l'autre.
 * Le texte humain naturel présente une variance plus importante.
 */
function detectTokenRatioAnomaly(text: string): BypassSignal {
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 10);
  if (sentences.length < 4) return { name: "token_ratio_anomaly", detected: false, score: 0, description: "Trop court pour l'analyse des ratios", positions: [] };

  const ratios = sentences.map(s => {
    const trimmed = s.trim();
    const chars = trimmed.length;
    const words = trimmed.split(/\s+/).length;
    return chars / Math.max(words, 1);
  });

  const mean = ratios.reduce((a, b) => a + b, 0) / ratios.length;
  const variance = ratios.reduce((s, v) => s + (v - mean) ** 2, 0) / ratios.length;
  const cv = mean > 0 ? Math.sqrt(variance) / mean : 0;

  // Texte naturel CV ~ 0.08-0.20 ; texte humanisé IA souvent < 0.06
  const score = cv < 0.04 ? 80 : cv < 0.06 ? 50 : cv < 0.08 ? 25 : 0;

  return {
    name: "token_ratio_anomaly",
    detected: score >= 25,
    score,
    description: score >= 25
      ? `Cohérence anormale des ratios caractères/mots (CV=${cv.toFixed(3)})`
      : "Ratios caractères/mots naturels",
    positions: [],
  };
}

// ── 7. Anomalie de ponctuation ───────────────────────────────────

/**
 * Le texte IA tend à utiliser un ensemble très restreint de signes de
 * ponctuation (virgules et points principalement), tandis que le texte
 * humain présente davantage de variété (tirets, points-virgules, etc.).
 */
function detectPunctuationAnomaly(text: string): BypassSignal {
  const allPunct = text.match(/[.,;:!?—\-–()\[\]{}"'«»''…\/]/g) ?? [];
  const totalPunct = allPunct.length;
  if (totalPunct < 5) return { name: "punctuation_anomaly", detected: false, score: 0, description: "Trop peu de ponctuation pour l'analyse", positions: [] };

  const uniqueTypes = new Set(allPunct).size;
  const uniqueRatio = uniqueTypes / totalPunct;

  const commaPeriod = allPunct.filter(p => p === "." || p === ",").length;
  const commaPeriodRatio = commaPeriod / totalPunct;

  let score = 0;

  // Texte long avec proportion virgules+points très élevée
  if (text.length > 200 && commaPeriodRatio > 0.92) {
    score = 70;
  } else if (commaPeriodRatio > 0.88) {
    score = 40;
  }

  // Peu de diversité de ponctuation
  if (uniqueRatio < 0.15) {
    score = Math.min(100, score + 20);
  }

  return {
    name: "punctuation_anomaly",
    detected: score >= 30,
    score,
    description: score >= 30
      ? `Ponctuation peu variée (types uniques=${uniqueTypes}, virgule+point=${(commaPeriodRatio * 100).toFixed(0)}%)`
      : "Diversité de ponctuation naturelle",
    positions: [],
  };
}

// ── 8. Uniformité des débuts de phrase ────────────────────────────

/**
 * Les rédacteurs humains varient la façon dont ils commencent leurs phrases.
 * L'humanisation IA a tendance à réutiliser les mêmes débuts (articles,
 * pronoms, démonstratifs) de manière répétitive.
 */
function detectSentenceStartUniformity(text: string): BypassSignal {
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 5);
  if (sentences.length < 4) return { name: "sentence_start_uniformity", detected: false, score: 0, description: "Trop court pour l'analyse des débuts de phrase", positions: [] };

  const starters: string[] = [];
  for (const s of sentences) {
    const trimmed = s.trim();
    const firstWord = trimmed.split(/\s+/)[0].toLowerCase().replace(/[^a-zàâäéèêëîïôöùûüç]/g, "");
    if (firstWord.length > 0) starters.push(firstWord);
  }

  if (starters.length < 4) return { name: "sentence_start_uniformity", detected: false, score: 0, description: "Trop peu de débuts de phrase exploitables", positions: [] };

  const uniqueStarterRatio = new Set(starters).size / starters.length;

  // Compter le début de phrase le plus fréquent
  const freq: Record<string, number> = {};
  for (const st of starters) freq[st] = (freq[st] ?? 0) + 1;
  const topStarterCount = Math.max(...Object.values(freq));
  const topStarterRatio = topStarterCount / starters.length;

  // Texte naturel ratio ~ 0.5-0.8 ; texte humanisé IA souvent < 0.35
  let score = uniqueStarterRatio < 0.25 ? 70 : uniqueStarterRatio < 0.35 ? 45 : uniqueStarterRatio < 0.45 ? 20 : 0;

  // Pénalité si un même début dépasse 30%
  if (topStarterRatio > 0.30) {
    score = Math.min(100, score + 20);
  }

  return {
    name: "sentence_start_uniformity",
    detected: score >= 25,
    score,
    description: score >= 25
      ? `Débuts de phrase peu variés (diversité=${(uniqueStarterRatio * 100).toFixed(0)}%, top=${topStarterCount}/${starters.length})`
      : "Variété naturelle des débuts de phrase",
    positions: [],
  };
}

// ── Score composite ────────────────────────────────────────────────

function computeBypassScore(signals: BypassSignal[]): number {
  if (signals.length === 0) return 0;

  // Weights: homoglyphes/zero-width most suspicious, structural heuristics moderate
  const weights: Record<string, number> = {
    homoglyphes: 0.25,
    zero_width_chars: 0.25,
    case_perturbation: 0.08,
    paraphrase_patterns: 0.15,
    structural_inconsistency: 0.10,
    voice_tense_shift: 0.12,
    token_ratio_anomaly: 0.10,
    punctuation_anomaly: 0.08,
    sentence_start_uniformity: 0.12,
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
    detectStructuralInconsistency(text),
    detectVoiceTenseShift(text),
    detectTokenRatioAnomaly(text),
    detectPunctuationAnomaly(text),
    detectSentenceStartUniformity(text),
  ];

  const score = computeBypassScore(signals);
  const bypassDetected = score >= 30; // Seuil de détection

  return {
    score,
    bypassDetected,
    signals,
  };
}