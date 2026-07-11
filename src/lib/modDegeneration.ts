/**
 * modDegeneration.ts — Neural Degeneration Detector
 *
 * Détecte les symptômes de dégénérescence des textes générés par IA :
 * - Répétitions de n-grammes (2-gram, 3-gram)
 * - Formulations génériques (phrases vides)
 * - Monotonie structurelle (phrases de longueur similaire)
 * - Cycles de contenu (répétition sémantique entre phrases)
 * - Faible créativité lexicale
 *
 * Produit un DegenerationScore (0-100) avec les causes détaillées.
 */

import { splitSentences } from "./utils";

// ── Types ──

export interface DegenerationCause {
  category: "ngram_repetition" | "generic_formulations" | "structural_monotony" | "content_cycles" | "lexical_poverty";
  label: string;
  explanation: string;
  score: number; // contribution au score total (0-100)
  details: string;
}

export interface DegenerationResult {
  score: number; // 0-100, plus élevé = plus de dégénérescence
  causes: DegenerationCause[];
  summary: string;
}

// ── Helpers ──

function extractNgrams(text: string, n: number): Map<string, number> {
  const words = text.toLowerCase().match(/\b[\wàâäéèêëîïôöùûüçÀÂÄÉÈÊËÎÏÔÖÙÛÜÇ']+\b/g) || [];
  const ngrams = new Map<string, number>();
  for (let i = 0; i <= words.length - n; i++) {
    const ng = words.slice(i, i + n).join(" ");
    ngrams.set(ng, (ngrams.get(ng) ?? 0) + 1);
  }
  return ngrams;
}

function computeNgramRepetition(text: string): { score: number; details: string } {
  const bigrams = extractNgrams(text, 2);
  const trigrams = extractNgrams(text, 3);
  const totalBigrams = Array.from(bigrams.values()).reduce((a, b) => a + b, 0);
  const totalTrigrams = Array.from(trigrams.values()).reduce((a, b) => a + b, 0);

  // Ratio of repeated n-grams (appearing >1 time)
  const repeatedBigrams = Array.from(bigrams.values()).filter(v => v > 1).length;
  const repeatedTrigrams = Array.from(trigrams.values()).filter(v => v > 1).length;

  const bigramRepeatRate = totalBigrams > 0 ? repeatedBigrams / bigrams.size : 0;
  const trigramRepeatRate = totalTrigrams > 0 ? repeatedTrigrams / trigrams.size : 0;

  // Combined score (weighted)
  const score = Math.min(100, Math.round((bigramRepeatRate * 30 + trigramRepeatRate * 50)));

  const details = `2-gram répétés: ${repeatedBigrams}/${bigrams.size} (${(bigramRepeatRate * 100).toFixed(1)}%), 3-gram répétés: ${repeatedTrigrams}/${trigrams.size} (${(trigramRepeatRate * 100).toFixed(1)}%)`;

  return { score, details };
}

// Generic filler phrases per language
const GENERIC_PHRASES: Record<string, string[]> = {
  fr: [
    "il est important de noter que", "il convient de souligner",
    "dans le cadre de", "en ce qui concerne", "il est essentiel de",
    "il ne fait aucun doute que", "comme nous l'avons vu",
    "il est clair que", "il est évident que",
    "d'une manière générale", "dans l'ensemble",
    "il est indéniable que", "il est unanimement reconnu que",
  ],
  en: [
    "it is important to note that", "it is worth mentioning",
    "in the context of", "it is essential to",
    "it is clear that", "it is evident that",
    "as we have seen", "in general terms",
    "it is widely recognized that", "there is no doubt that",
    "as mentioned earlier", "it goes without saying",
  ],
  ar: [
    "من المهم أن نلاحظ", "من الضروري الإشارة إلى",
    "في هذا السياق", "من ناحية أخرى",
    "لا يمكن إنكار", "في ضوء ذلك",
    "من جهة أخرى", "علاوة على ذلك",
    "بناءً على ما تقدم", "تكمن الأهمية في",
  ],
};

function detectLanguage(text: string): string {
  const arChars = (text.match(/[\u0600-\u06FF]/g) || []).length;
  const totalChars = text.replace(/\s/g, "").length || 1;
  if (arChars / totalChars > 0.2) return "ar";
  // Simple FR vs EN heuristic
  const frIndicators = (text.match(/\b(le|la|les|de|des|du|un|une|et|est|sont|dans|pour|que|qui|par|sur|avec)\b/gi) || []).length;
  const enIndicators = (text.match(/\b(the|is|are|of|and|in|to|that|it|for|was|were|with|this|from)\b/gi) || []).length;
  return frIndicators > enIndicators ? "fr" : "en";
}

function computeGenericFormulations(text: string): { score: number; details: string } {
  const lang = detectLanguage(text);
  const phrases = GENERIC_PHRASES[lang] ?? GENERIC_PHRASES["en"];
  const lower = text.toLowerCase();
  let matchCount = 0;
  const matched: string[] = [];

  for (const phrase of phrases) {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "gi");
    const matches = lower.match(regex);
    if (matches && matches.length > 0) {
      matchCount += matches.length;
      matched.push(`${phrase} (${matches.length}x)`);
    }
  }

  // Score: each unique generic phrase adds ~8 pts, max 60
  const score = Math.min(60, matched.length * 8);
  const details = matched.length > 0
    ? `${matched.length} formulations génériques trouvées: ${matched.slice(0, 5).join(", ")}${matched.length > 5 ? ` +${matched.length - 5} autres` : ""}`
    : "Aucune formulation générique détectée";

  return { score, details };
}

function computeStructuralMonotony(text: string): { score: number; details: string } {
  const sentences = splitSentences(text);
  if (sentences.length < 4) return { score: 0, details: "Pas assez de phrases pour évaluer" };

  const lengths = sentences.map(s => s.trim().split(/\s+/).length);
  const avg = lengths.reduce((a, b) => a + b, 0) / lengths.length;
  const variance = lengths.reduce((a, l) => a + Math.pow(l - avg, 2), 0) / lengths.length;
  const stdDev = Math.sqrt(variance);
  const cv = avg > 0 ? stdDev / avg : 0; // coefficient of variation

  // Low CV = high monotony. CV < 0.2 = very monotonous
  // AI texts typically have CV 0.15-0.25, human texts 0.3-0.6
  let score: number;
  if (cv < 0.15) score = 80;
  else if (cv < 0.2) score = 60;
  else if (cv < 0.25) score = 40;
  else if (cv < 0.3) score = 20;
  else score = 5;

  // Also check for rhythmic patterns (alternating long-short)
  let rhythmicPatterns = 0;
  for (let i = 1; i < lengths.length; i++) {
    if (Math.abs(lengths[i] - lengths[i - 1]) <= 2) rhythmicPatterns++;
  }
  const rhythmicRatio = rhythmicPatterns / Math.max(1, lengths.length - 1);
  if (rhythmicRatio > 0.7) score = Math.min(100, score + 15);

  const details = `CV=${cv.toFixed(3)}, σ=${stdDev.toFixed(1)} mots, μ=${avg.toFixed(1)} mots, similarité rythmique=${(rhythmicRatio * 100).toFixed(0)}%`;

  return { score, details };
}

function computeContentCycles(text: string): { score: number; details: string } {
  const sentences = splitSentences(text);
  if (sentences.length < 6) return { score: 0, details: "Pas assez de phrases" };

  // Compare each sentence with the one N positions before it
  let cycleCount = 0;
  const window = Math.max(2, Math.floor(sentences.length / 3));
  const wordsSets = sentences.map(s => new Set(s.toLowerCase().split(/\s+/)));

  for (let i = window; i < sentences.length; i++) {
    const current = wordsSets[i];
    const earlier = wordsSets[i - window];
    if (current.size === 0 || earlier.size === 0) continue;

    // Jaccard similarity
    const intersection = [...current].filter(w => earlier.has(w)).length;
    const union = new Set([...current, ...earlier]).size;
    const jaccard = union > 0 ? intersection / union : 0;

    if (jaccard > 0.6) cycleCount++;
  }

  const totalComparisons = Math.max(1, sentences.length - window);
  const cycleRate = cycleCount / totalComparisons;
  const score = Math.min(80, Math.round(cycleRate * 160));

  const details = `Fenêtre=${window}, ${cycleCount}/${totalComparisons} paires similaires (${(cycleRate * 100).toFixed(1)}%)`;

  return { score, details };
}

function computeLexicalPoverty(text: string): { score: number; details: string } {
  const words = text.toLowerCase().match(/\b[\wàâäéèêëîïôöùûüçÀÂÄÉÈÊËÎÏÔÖÙÛÜÇ']+\b/g) || [];
  if (words.length < 20) return { score: 0, details: "Texte trop court" };

  const unique = new Set(words).size;
  const ttr = unique / words.length; // Type-Token Ratio

  // TTR < 0.4 = very poor vocabulary
  let score: number;
  if (ttr < 0.3) score = 80;
  else if (ttr < 0.4) score = 60;
  else if (ttr < 0.5) score = 40;
  else if (ttr < 0.6) score = 20;
  else score = 5;

  const details = `TTR=${ttr.toFixed(3)}, ${unique} mots uniques sur ${words.length} (${(ttr * 100).toFixed(1)}%)`;

  return { score, details };
}

// ── API publique ──

/**
 * Analyze text for neural degeneration signals.
 * Returns a score 0-100 (higher = more degenerated) with detailed causes.
 */
export function analyzeDegeneration(text: string): DegenerationResult {
  if (!text.trim() || text.length < 100) {
    return { score: 0, causes: [], summary: "Texte trop court pour l'analyse de dégénérescence." };
  }

  const causes: DegenerationCause[] = [];

  // 1. N-gram repetition
  const ngram = computeNgramRepetition(text);
  if (ngram.score > 10) {
    causes.push({
      category: "ngram_repetition",
      label: "Répétition de n-grammes",
      explanation: "Les textes IA ont tendance à répéter les mêmes séquences de mots.",
      score: ngram.score,
      details: ngram.details,
    });
  }

  // 2. Generic formulations
  const generic = computeGenericFormulations(text);
  if (generic.score > 10) {
    causes.push({
      category: "generic_formulations",
      label: "Formulations génériques",
      explanation: "L'IA utilise fréquemment des phrases vides de contenu informatif.",
      score: generic.score,
      details: generic.details,
    });
  }

  // 3. Structural monotony
  const monotony = computeStructuralMonotony(text);
  if (monotony.score > 15) {
    causes.push({
      category: "structural_monotony",
      label: "Monotonie structurelle",
      explanation: "Les phrases ont des longueurs et des rythmes anormalement réguliers.",
      score: monotony.score,
      details: monotony.details,
    });
  }

  // 4. Content cycles
  const cycles = computeContentCycles(text);
  if (cycles.score > 10) {
    causes.push({
      category: "content_cycles",
      label: "Cycles de contenu",
      explanation: "Le contenu revient sur les mêmes idées à intervalles réguliers.",
      score: cycles.score,
      details: cycles.details,
    });
  }

  // 5. Lexical poverty
  const lexical = computeLexicalPoverty(text);
  if (lexical.score > 15) {
    causes.push({
      category: "lexical_poverty",
      label: "Pauvreté lexicale",
      explanation: "Le vocabulaire est peu diversifié, signe d'un texte généré.",
      score: lexical.score,
      details: lexical.details,
    });
  }

  // Composite score (weighted average of detected causes)
  const weights: Record<string, number> = {
    ngram_repetition: 0.25,
    generic_formulations: 0.20,
    structural_monotony: 0.25,
    content_cycles: 0.15,
    lexical_poverty: 0.15,
  };

  let totalWeight = 0;
  let weightedSum = 0;
  for (const cause of causes) {
    const w = weights[cause.category] ?? 0.1;
    weightedSum += cause.score * w;
    totalWeight += w;
  }

  const score = totalWeight > 0 ? Math.min(100, Math.round(weightedSum / totalWeight)) : 0;

  // Generate summary
  let summary: string;
  if (score < 20) {
    summary = "Faible dégénérescence neurale — le texte présente une diversité satisfaisante.";
  } else if (score < 50) {
    summary = `Dégénérescence modérée (${causes.length} signaux détectés). Principalement : ${causes.sort((a, b) => b.score - a.score).slice(0, 2).map(c => c.label.toLowerCase()).join(", ")}.`;
  } else {
    summary = `Forte dégénérescence neurale (${causes.length} signaux détectés). Le texte présente des patterns typiques de génération IA.`;
  }

  return { score, causes, summary };
}

// ── AnalysisModule wrapper (observation-only) ──────────────────────

import type { AnalysisModule, AnalysisContext, AnalysisModuleResult } from "./AnalysisModule";

export const modDegeneration: AnalysisModule = {
  id: "degeneration",
  label: "Dégénérescence neurale",
  weight: 0,
  execute(_text: string, _ctx: AnalysisContext): AnalysisModuleResult {
    const result = analyzeDegeneration(_text);
    return {
      score: result.score,
      data: {
        causeCount: result.causes.length,
        summary: result.summary,
      },
    };
  },
};