/**
 * Module Style Stability — mesure la cohérence du style au sein d'un même texte.
 *
 * Découpe le texte en sections (paragraphes ou tronçons de ~200 mots),
 * calcule la variance de métriques stylistiques clés entre les sections,
 * et retourne un score de stabilité (0-100, 100 = style parfaitement cohérent).
 *
 * Poids 0 (observationnel) — n'affecte pas le score IA composite.
 */

import type { AnalysisModule, AnalysisContext, AnalysisModuleResult } from "./AnalysisModule";

// ── Helpers locaux ───────────────────────────────────────────────────

/** Découpe un texte en phrases (approche simplifiée). */
function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?…])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/** Découpe une chaîne en mots minuscules. */
function toWords(text: string): string[] {
  return text
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 0 && /[a-zàâäéèêëïîôùûüÿçœæ]/i.test(w));
}

/** Moyenne d'un tableau de nombres. */
function mean(nums: number[]): number {
  if (nums.length === 0) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

/** Écart-type d'un tableau de nombres. */
function stdDev(nums: number[]): number {
  if (nums.length < 2) return 0;
  const m = mean(nums);
  const variance = nums.reduce((sum, v) => sum + (v - m) ** 2, 0) / (nums.length - 1);
  return Math.sqrt(variance);
}

/** Coefficient de variation (CV = σ/μ). */
function cv(nums: number[]): number {
  const m = mean(nums);
  if (m === 0) return 0;
  return stdDev(nums) / Math.abs(m);
}

// ── Chunking ─────────────────────────────────────────────────────────

const TARGET_CHUNK_WORDS = 200;

/**
 * Découpe un texte en sections d'au moins ~TARGET_CHUNK_WORDS mots.
 * Utilise les paragraphes d'abord ; les longs paragraphes sont re-découpés.
 */
function chunkText(text: string): string[] {
  // 1. Séparer par double-retour puis simple-retour
  const rawParagraphs = text
    .split(/\n\n|\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  if (rawParagraphs.length === 0) return [];

  // 2. Pour chaque paragraphe, si > TARGET_CHUNK_WORDS mots, le découper
  const chunks: string[] = [];
  for (const para of rawParagraphs) {
    const words = toWords(para);
    if (words.length === 0) continue;

    if (words.length <= TARGET_CHUNK_WORDS) {
      chunks.push(para);
    } else {
      // Découper en tronçons de ~TARGET_CHUNK_WORDS mots sur les espaces
      const paraWords = para.split(/\s+/).filter((w) => w.length > 0);
      let pos = 0;
      while (pos < paraWords.length) {
        const end = Math.min(pos + TARGET_CHUNK_WORDS, paraWords.length);
        chunks.push(paraWords.slice(pos, end).join(" "));
        pos = end;
      }
    }
  }

  return chunks;
}

// ── Métriques par chunk ──────────────────────────────────────────────

interface ChunkMetrics {
  avgSentenceLength: number;
  vocabularyDensity: number;
  avgWordLength: number;
}

function computeChunkMetrics(chunk: string): ChunkMetrics {
  const words = toWords(chunk);
  const sentences = splitSentences(chunk);

  const wc = words.length;
  const sc = sentences.length;

  if (wc === 0 || sc === 0) {
    return { avgSentenceLength: 0, vocabularyDensity: 0, avgWordLength: 0 };
  }

  // Longueur moyenne de phrase (mots/phrase)
  const avgSentenceLength = wc / sc;

  // Densité lexicale (TTR)
  const unique = new Set(words);
  const vocabularyDensity = unique.size / wc;

  // Longueur moyenne de mot
  const avgWordLength = words.reduce((s, w) => s + w.length, 0) / wc;

  return {
    avgSentenceLength,
    vocabularyDensity,
    avgWordLength,
  };
}

// ── Module ───────────────────────────────────────────────────────────

export const modStyleStability: AnalysisModule = {
  id: "styleStability",
  label: "Stabilité de style",
  weight: 0.0,

  execute(text: string, _ctx: AnalysisContext): AnalysisModuleResult {
    const chunks = chunkText(text);

    // Moins de 2 chunks → impossible de mesurer l'instabilité
    if (chunks.length < 2) {
      return {
        score: 100,
        data: {
          avgCV: 0,
          sentenceLengthCV: 0,
          vocabularyCV: 0,
          wordLengthCV: 0,
          chunkCount: chunks.length,
        },
      };
    }

    // Calculer les métriques pour chaque chunk
    const allMetrics = chunks.map(computeChunkMetrics);

    // Coefficient de variation pour chaque dimension
    const sentenceLengthCV = cv(allMetrics.map((m) => m.avgSentenceLength));
    const vocabularyCV = cv(allMetrics.map((m) => m.vocabularyDensity));
    const wordLengthCV = cv(allMetrics.map((m) => m.avgWordLength));

    // Moyenne des CVs
    const avgCV = (sentenceLengthCV + vocabularyCV + wordLengthCV) / 3;

    // Inverser : CV élevé = stabilité faible
    const stabilityScore = Math.max(0, Math.min(100, (1 - Math.min(avgCV, 1)) * 100));

    return {
      score: Math.round(stabilityScore),
      data: {
        avgCV: Math.round(avgCV * 1000) / 1000,
        sentenceLengthCV: Math.round(sentenceLengthCV * 1000) / 1000,
        vocabularyCV: Math.round(vocabularyCV * 1000) / 1000,
        wordLengthCV: Math.round(wordLengthCV * 1000) / 1000,
        chunkCount: chunks.length,
      },
    };
  },
};