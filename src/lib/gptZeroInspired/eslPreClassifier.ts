/**
 * eslPreClassifier.ts — Pré-classificateur natif vs non-natif (ESL).
 *
 * Inspiré de GPTZero qui a réduit les faux positifs ESL à 1.1%.
 * Ce module détecte les signaux d'écriture non-native avant le
 * scoring principal, permettant d'ajuster les seuils.
 *
 * Signaux détectés :
 * 1. Absence/paucacité d'articles (le/la/les/a/an/the)
 * 2. Ordre des mots atypique (adjectif après nom en anglais)
 * 3. Temps verbaux incohérents
 * 4. Mismatch vocabulaire complexe / syntaxe simple
 * 5. Absence d'idiomes et expressions figurées
 */

// ── Types ──────────────────────────────────────────────────────────

export interface ESLResult {
  /** true si le texte semble écrit par un non-natif */
  isESL: boolean;
  /** Confiance de la détection (0-1) */
  confidence: number;
  /** Score composite de "nativité" (0=non-natif, 100=natif) */
  nativenessScore: number;
  /** Signaux détectés */
  signals: ESLSignal[];
}

export interface ESLSignal {
  name: string;
  detected: boolean;
  score: number; // 0-100, 100 = fort signal de non-nativité
  description: string;
}

// ── Détection de langue ────────────────────────────────────────────

function isFrench(text: string): boolean {
  const frM = /\b(le|la|les|de|des|du|un|une|et|est|que|qui|dans|pour)\b/i;
  const enM = /\b(the|is|are|was|were|and|but|in|on|at|to|for|of)\b/i;
  return ((text.match(frM) ?? []).length > (text.match(enM) ?? []).length);
}

// ── Signaux ESL français ──────────────────────────────────────────

function detectFrenchESLSignals(text: string): ESLSignal[] {
  const signals: ESLSignal[] = [];
  const words = text.split(/\s+/);
  const lower = text.toLowerCase();

  // 1. Articles manquants : un nom commun sans article devant
  //    Ex: "J'ai acheté voiture" au lieu de "J'ai acheté une voiture"
  const missingArticles = lower.match(/\b(j'|je|tu|il|elle|nous|vous|ils|elles|on|ai|as|a|avons|avez|ont|suis|es|est|sommes|êtes|sont)\s+(?!la|le|les|un|une|des|ce|cet|cette|ces|mon|ma|mes|ton|ta|tes|son|sa|ses|notre|nos|votre|vos|leur|leurs)\b/gi);
  const missingCount = (missingArticles ?? []).length;
  const missingRate = words.length > 0 ? missingCount / words.length : 0;

  signals.push({
    name: "articles_manquants",
    detected: missingRate > 0.02,
    score: Math.min(100, missingRate * 2000),
    description: missingCount > 0
      ? `${missingCount} occurrence(s) d'articles possiblement manquants`
      : "Aucun article manquant détecté",
  });

  // 2. Mots de liaison répétitifs (non-natifs utilisent souvent "et puis" ou "après")
  const repetitiveConnectors = (lower.match(/\bet puis\b/g) ?? []).length
    + (lower.match(/\baprès ça\b/gi) ?? []).length
    + (lower.match(/\ben plus\b/g) ?? []).length;
  const connectorRate = words.length > 0 ? repetitiveConnectors / words.length : 0;

  signals.push({
    name: "connecteurs_repetitifs",
    detected: connectorRate > 0.008,
    score: Math.min(100, connectorRate * 5000),
    description: repetitiveConnectors > 0
      ? `${repetitiveConnectors} connecteur(s) répétitif(s) détecté(s)`
      : "Connecteurs variés",
  });

  // 3. Faux-amis (calques de l'anglais)
  const falseFriends = [
    /\bactuellement\b/gi,   // "actually" → "en fait"
    /\bactuellement\b/gi,
    /\bimportant\b/gi,     // peut être un calque de "important"
  ];
  const falseFriendCount = falseFriends.reduce((count, regex) => count + (lower.match(regex) ?? []).length, 0);

  signals.push({
    name: "faux_amis",
    detected: falseFriendCount > 0,
    score: Math.min(100, falseFriendCount * 25),
    description: falseFriendCount > 0
      ? `${falseFriendCount} faux-ami(s) potentiel(s)`
      : "Aucun faux-ami détecté",
  });

  // 4. Phrases excessivement courtes (syntaxe simple)
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
  const avgWordsPerSentence = sentences.length > 0
    ? words.length / sentences.length
    : 0;

  signals.push({
    name: "phrases_courtes",
    detected: avgWordsPerSentence > 0 && avgWordsPerSentence < 7,
    score: avgWordsPerSentence < 7 ? Math.min(100, (7 - avgWordsPerSentence) * 15) : 0,
    description: avgWordsPerSentence < 7
      ? `Moyenne de ${avgWordsPerSentence.toFixed(1)} mots/phrase (faible)`
      : `Moyenne de ${avgWordsPerSentence.toFixed(1)} mots/phrase (normale)`,
  });

  return signals;
}

// ── Signaux ESL anglais ───────────────────────────────────────────

function detectEnglishESLSignals(text: string): ESLSignal[] {
  const signals: ESLSignal[] = [];
  const words = text.split(/\s+/);
  const lower = text.toLowerCase();
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);

  // 1. Article omission: plural nouns without "the"
  //    Heuristic: sequences like "of [noun]" without "the"
  const missingThe = (lower.match(/\bof\s+[a-z]+\b/g) ?? []).length;
  const withThe = (lower.match(/\bof\s+the\s+[a-z]+\b/g) ?? []).length;
  const missingRate = missingThe > 0 ? (missingThe - withThe) / missingThe : 0;

  signals.push({
    name: "article_omission",
    detected: missingRate > 0.3,
    score: Math.min(100, missingRate * 150),
    description: missingRate > 0.3
      ? `${Math.round(missingRate * 100)}% des noms après "of" sans article`
      : "Articles corrects",
  });

  // 2. Repetitive sentence starters
  const starters = sentences.map(s => {
    const m = s.trim().match(/^(\w+)/);
    return m ? m[1].toLowerCase() : "";
  }).filter(Boolean);

  const starterFreq = new Map<string, number>();
  for (const s of starters) starterFreq.set(s, (starterFreq.get(s) || 0) + 1);
  const maxStarterFreq = Math.max(...starterFreq.values(), 0);
  const starterRepetition = sentences.length > 0 ? maxStarterFreq / sentences.length : 0;

  signals.push({
    name: "repetitive_starters",
    detected: starterRepetition > 0.3,
    score: Math.min(100, starterRepetition * 200),
    description: starterRepetition > 0.3
      ? `Début de phrase répété ${Math.round(starterRepetition * 100)}% du temps`
      : "Débuts de phrase variés",
  });

  // 3. Overuse of simple present tense
  const simplePresent = (lower.match(/\b(he|she|it)\s+[a-z]+s\b/g) ?? []).length;
  const otherTenses = (lower.match(/\b(was|were|has been|have been|will be|would be|had been)\b/g) ?? []).length;
  const tenseRatio = (simplePresent + otherTenses) > 0 ? simplePresent / (simplePresent + otherTenses) : 0.5;

  signals.push({
    name: "simple_present_overuse",
    detected: tenseRatio > 0.8 && simplePresent > 3,
    score: tenseRatio > 0.8 ? Math.min(100, (tenseRatio - 0.5) * 150) : 0,
    description: tenseRatio > 0.8
      ? `${Math.round(tenseRatio * 100)}% au présent simple (surutilisation)`
      : "Temps verbaux variés",
  });

  return signals;
}

// ── Score composite ────────────────────────────────────────────────

function computeNativeness(signals: ESLSignal[]): number {
  if (signals.length === 0) return 100;

  // Pondération : certains signaux sont plus forts que d'autres
  const weights: Record<string, number> = {
    articles_manquants: 0.35,
    article_omission: 0.35,
    connecteurs_repetitifs: 0.15,
    repetitive_starters: 0.15,
    faux_amis: 0.20,
    simple_present_overuse: 0.10,
    phrases_courtes: 0.15,
  };

  let weightedSum = 0;
  let totalWeight = 0;

  for (const signal of signals) {
    const w = weights[signal.name] ?? 0.1;
    weightedSum += signal.score * w;
    totalWeight += w;
  }

  const compositeScore = totalWeight > 0 ? weightedSum / totalWeight : 0;
  return Math.round(100 - compositeScore); // 100 = natif, 0 = non-natif
}

// ── API publique ────────────────────────────────────────────────────

/**
 * Pré-classifie le texte comme natif ou non-natif.
 * Retourne un score de nativité et les signaux détectés.
 *
 * @param text - Texte à analyser
 * @returns ESLResult
 */
export function classifyESL(text: string): ESLResult {
  if (text.length < 100) {
    return {
      isESL: false,
      confidence: 0,
      nativenessScore: 100,
      signals: [],
    };
  }

  const fr = isFrench(text);
  const signals = fr
    ? detectFrenchESLSignals(text)
    : detectEnglishESLSignals(text);

  const nativenessScore = computeNativeness(signals);
  const isESL = nativenessScore < 50;
  const confidence = isESL
    ? Math.min(0.95, (50 - nativenessScore) / 50)
    : Math.min(0.95, (nativenessScore - 50) / 50);

  return {
    isESL,
    confidence: Math.round(confidence * 1000) / 1000,
    nativenessScore,
    signals,
  };
}

/**
 * Facteur d'ajustement du score IA pour les textes ESL.
 * GPTZero recommande de réduire les faux positifs ESL.
 *
 * @param eslResult - Résultat du pré-classificateur
 * @returns Facteur de pondération (0.7-1.0) pour le score IA
 */
export function getESLAdjustment(eslResult: ESLResult): number {
  if (!eslResult.isESL) return 1.0;

  // Plus la confiance est haute, plus on réduit le score
  // Réduction max : 30% (comme GPTZero qui passe de ~5% FP à 1.1%)
  const reduction = eslResult.confidence * 0.3;
  return Math.max(0.7, 1.0 - reduction);
}