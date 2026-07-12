/**
 * documentWeighting.ts — Pondération document-level par distribution des scores.
 *
 * GPTZero affirme que les résultats document-level sont plus fiables
 * que les résultats phrase-level. Ce module ajuste le score composite
 * en fonction de la distribution statistique des scores par phrase :
 *
 * - **Variance élevée** → signe de contenu mixte, on ajuste vers le centre
 * - **Skewness positif** → la plupart des phrases sont humaines, quelques IA
 * - **Skewness négatif** → la plupart sont IA, quelques humaines
 * - **Kurtosis élevé** → distribution bimodale (signal fort de mixte)
 */

import { splitSentences } from "../utils";

// ── Heuristique rapide (sans récursion) ──────────────────────────────

function quickSentenceScore(sentence: string): number {
  if (sentence.trim().length < 20) return 15;
  if (sentence.length < 50) return 25;
  const lower = sentence.toLowerCase();
  const words = lower.match(/\b[\wàâäéèêëîïôöùûüç]+\b/g) || [];
  if (words.length === 0) return 20;
  let score = 20;
  const aiConnectors = /\b(en outre|par conséquent|il est important de noter|en d'autres termes|de plus|en effet|il convient de)\b/i;
  const m = lower.match(aiConnectors);
  if (m) score += m.length * 8;
  const uniqueRatio = new Set(words).size / words.length;
  if (uniqueRatio < 0.6) score += 15;
  if (!/\b(je|nous|mon|ma|mes|notre)\b/i.test(lower) && words.length > 8) score += 10;
  return Math.min(100, score);
}

// ── Types ──────────────────────────────────────────────────────────

export interface DocumentWeightingResult {
  /** Score ajusté par la distribution */
  adjustedScore: number;
  /** Score original (composite) */
  originalScore: number;
  /** Variance des scores par phrase */
  variance: number;
  /** Skewness (asymétrie) des scores par phrase */
  skewness: number;
  /** Kurtosis (applatissement) — élevé = bimodal */
  kurtosis: number;
  /** Nombre de phrases analysées */
  sentenceCount: number;
  /** Facteur d'ajustement appliqué (1.0 = aucun ajustement) */
  adjustmentFactor: number;
  /** Description textuelle de l'ajustement */
  adjustmentReason: string;
}

// ── Statistiques ───────────────────────────────────────────────────

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function variance(values: number[]): number {
  if (values.length < 2) return 0;
  const m = mean(values);
  return values.reduce((s, v) => s + (v - m) ** 2, 0) / values.length;
}

function skewness(values: number[]): number {
  if (values.length < 3) return 0;
  const m = mean(values);
  const v = variance(values);
  if (v === 0) return 0;
  const sd = Math.sqrt(v);
  const n = values.length;
  const sum = values.reduce((s, x) => s + ((x - m) / sd) ** 3, 0);
  return (n / ((n - 1) * (n - 2))) * sum;
}

function kurtosis(values: number[]): number {
  if (values.length < 4) return 0;
  const m = mean(values);
  const v = variance(values);
  if (v === 0) return 0;
  const sd = Math.sqrt(v);
  const n = values.length;
  const sum = values.reduce((s, x) => s + ((x - m) / sd) ** 4, 0);
  // Kurtosis excess
  return ((n * (n + 1)) / ((n - 1) * (n - 2) * (n - 3))) * sum
    - (3 * (n - 1) ** 2) / ((n - 2) * (n - 3));
}

// ── Ajustement ─────────────────────────────────────────────────────

/**
 * Calcule un facteur d'ajustement basé sur la distribution.
 * Le facteur est dans [0.85, 1.15] — on ne veut pas de changements drastiques.
 */
function computeAdjustmentFactor(
  var_: number,
  skew: number,
  kurt: number,
  sentenceCount: number,
): { factor: number; reason: string } {
  // Pour les textes courts, aucun ajustement
  if (sentenceCount < 4) return { factor: 1.0, reason: "Texte trop court pour ajustement distributionnel" };

  let factor = 1.0;
  let reason = "";
  const adjustments: string[] = [];

  // 1. Variance élevée → contenu hétérogène, tirer vers le centre
  if (var_ > 400) { // std > 20
    const pull = Math.min(0.05, (var_ - 400) / 5000);
    factor -= pull;
    adjustments.push(`variance élevée (${Math.round(Math.sqrt(var_))})`);
  }

  // 2. Skewness positif fort → majorité humaine avec quelques phrases IA
  //    On réduit légèrement le score (les phrases IA sont minoritaires)
  if (skew > 1.0) {
    const pull = Math.min(0.08, (skew - 1.0) * 0.04);
    factor -= pull;
    adjustments.push(`asymétrie positive (${skew.toFixed(2)})`);
  }

  // 3. Skewness négatif fort → majorité IA avec quelques phrases humaines
  //    On augmente légèrement le score
  if (skew < -1.0) {
    const pull = Math.min(0.08, (-skew - 1.0) * 0.04);
    factor += pull;
    adjustments.push(`asymétrie négative (${skew.toFixed(2)})`);
  }

  // 4. Kurtosis élevé (excess > 2) → distribution bimodale = contenu mixte
  if (kurt > 2) {
    // En bimodal, le score moyen est moins représentatif
    // On ajuste vers 50 (zone incertaine)
    factor = factor * 0.92 + 0.08 * (50 / 50); // pull vers 1.0 → neutre
    adjustments.push(`distribution bimodale (kurtosis ${kurt.toFixed(2)})`);
  }

  // Clamp le facteur
  factor = Math.max(0.85, Math.min(1.15, factor));

  if (adjustments.length === 0) {
    reason = "Distribution normale — aucun ajustement";
  } else {
    reason = `Ajustements : ${adjustments.join(", ")}`;
  }

  return { factor, reason };
}

// ── API publique ────────────────────────────────────────────────────

/**
 * Pondère le score composite par la distribution des scores par phrase.
 *
 * @param text - Texte complet
 * @param originalScore - Score composite déjà calculé
 * @returns DocumentWeightingResult avec score ajusté et métadonnées
 */
export function weightByDistribution(
  text: string,
  originalScore: number,
): DocumentWeightingResult {
  const sentences = splitSentences(text);

  if (sentences.length < 4) {
    return {
      adjustedScore: originalScore,
      originalScore,
      variance: 0,
      skewness: 0,
      kurtosis: 0,
      sentenceCount: sentences.length,
      adjustmentFactor: 1.0,
      adjustmentReason: "Texte trop court pour ajustement distributionnel",
    };
  }

  // Scorifier chaque phrase (seulement les phrases >= 20 chars)
  const scorableSentences = sentences.filter(s => s.trim().length >= 20);
  const sentenceScores = scorableSentences.map(s => quickSentenceScore(s));

  if (sentenceScores.length < 3) {
    return {
      adjustedScore: originalScore,
      originalScore,
      variance: 0,
      skewness: 0,
      kurtosis: 0,
      sentenceCount: sentences.length,
      adjustmentFactor: 1.0,
      adjustmentReason: "Pas assez de phrases scorables",
    };
  }

  const var_ = variance(sentenceScores);
  const skew = skewness(sentenceScores);
  const kurt = kurtosis(sentenceScores);
  const { factor, reason } = computeAdjustmentFactor(var_, skew, kurt, sentenceScores.length);

  const adjustedScore = Math.round(Math.max(0, Math.min(100, originalScore * factor)));

  return {
    adjustedScore,
    originalScore,
    variance: Math.round(var_ * 10) / 10,
    skewness: Math.round(skew * 100) / 100,
    kurtosis: Math.round(kurt * 100) / 100,
    sentenceCount: sentences.length,
    adjustmentFactor: Math.round(factor * 1000) / 1000,
    adjustmentReason: reason,
  };
}