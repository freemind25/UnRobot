/**
 * LIC — Mode Weight Profiles.
 *
 * Poids de métriques par mode d'humanisation.
 * Chaque profil ajuste les 12 poids composites pour refléter
 * ce qui compte le plus pour un style donné.
 *
 * Les poids sont scientifiquement motivés :
 * - Le mode "natural" booste la variation et la personnalisation
 * - Le mode "academic" booste la profondeur et le vocabulaire
 * - Le mode "business" booste la structure et la perfection
 * - Etc.
 *
 * La somme des poids de chaque profil est exactement 1.0.
 *
 * Phase 1.1 — Sprint 6 (pondération LIC par mode).
 */

import type { HumanizeModeV2 } from '../humanizationV2';

export interface ModeWeightProfile {
  id: HumanizeModeV2;
  weights: Record<string, number>;
  description: string;
}

/** Poids par défaut (identiques à METRIC_CONFIGS, somme = 1.0). */
const DEFAULT_WEIGHTS: Record<string, number> = {
  burstiness: 0.13,
  vocabulary: 0.10,
  transition: 0.09,
  perfection: 0.05,
  voice: 0.10,
  perplexity: 0.14,
  depth: 0.05,
  structure: 0.09,
  semanticRepetition: 0.05,
  personalization: 0.05,
  paraphrase: 0.05,
  style: 0.03,
  questionAvoidance: 0.04,
  orthographicPerfection: 0.03,
};

// ── Helpers de construction ─────────────────────────────────────────────

/** Fusionne les overrides dans les poids par défaut et normalise à 1.0. */
function buildProfile(
  id: HumanizeModeV2,
  overrides: Record<string, number>,
  description: string,
): ModeWeightProfile {
  const weights: Record<string, number> = {};
  let sum = 0;

  for (const [metric, defaultW] of Object.entries(DEFAULT_WEIGHTS)) {
    const w = overrides[metric] ?? defaultW;
    weights[metric] = w;
    sum += w;
  }

  // Normalisation exacte à 1.0
  if (sum !== 0 && sum !== 1) {
    for (const key of Object.keys(weights)) {
      weights[key] = Math.round((weights[key]! / sum) * 1000) / 1000;
    }
    // Correction de l'arrondi sur le plus gros poids
    const newSum = Object.values(weights).reduce((a, b) => a + b, 0);
    const diff = Math.round((1 - newSum) * 1000) / 1000;
    const maxKey = Object.entries(weights).sort((a, b) => b[1] - a[1])[0]![0];
    weights[maxKey] = Math.round((weights[maxKey]! + diff) * 1000) / 1000;
  }

  return { id, weights, description };
}

// ── Profils par mode ────────────────────────────────────────────────────

export const MODE_WEIGHT_PROFILES: Record<HumanizeModeV2, ModeWeightProfile> = {
  natural: buildProfile('natural', {
    burstiness: 0.20,
    vocabulary: 0.09,
    transition: 0.07,
    perfection: 0.03,
    voice: 0.11,
    perplexity: 0.13,
    depth: 0.04,
    structure: 0.03,
    semanticRepetition: 0.05,
    personalization: 0.09,
    paraphrase: 0.04,
    style: 0.03,
    questionAvoidance: 0.05,
    orthographicPerfection: 0.04,
  }, 'Booste la variation phrastique, la personnalisation et l\'évitement des questions. Réduit l\'importance de la structure et de la perfection.'),

  academic: buildProfile('academic', {
    burstiness: 0.09,
    vocabulary: 0.13,
    transition: 0.07,
    perfection: 0.05,
    voice: 0.04,
    perplexity: 0.13,
    depth: 0.09,
    structure: 0.11,
    semanticRepetition: 0.05,
    personalization: 0.02,
    paraphrase: 0.06,
    style: 0.07,
    questionAvoidance: 0.05,
    orthographicPerfection: 0.03,
  }, 'Booste la profondeur, le vocabulaire et la structure. Réduit la voix générique et la personnalisation.'),

  business: buildProfile('business', {
    burstiness: 0.09,
    vocabulary: 0.07,
    transition: 0.09,
    perfection: 0.09,
    voice: 0.04,
    perplexity: 0.13,
    depth: 0.07,
    structure: 0.11,
    semanticRepetition: 0.05,
    personalization: 0.02,
    paraphrase: 0.06,
    style: 0.09,
    questionAvoidance: 0.04,
    orthographicPerfection: 0.05,
  }, 'Booste la perfection, la structure et la profondeur. Réduit la voix et la personnalisation.'),

  journalistic: buildProfile('journalistic', {
    burstiness: 0.16,
    vocabulary: 0.09,
    transition: 0.07,
    perfection: 0.02,
    voice: 0.13,
    perplexity: 0.13,
    depth: 0.09,
    structure: 0.05,
    semanticRepetition: 0.05,
    personalization: 0.04,
    paraphrase: 0.04,
    style: 0.03,
    questionAvoidance: 0.06,
    orthographicPerfection: 0.04,
  }, 'Booste la voix, la variation et la profondeur. Le mode journalistique valorise les questions (interviews).'),

  creative: buildProfile('creative', {
    burstiness: 0.20,
    vocabulary: 0.14,
    transition: 0.03,
    perfection: 0.02,
    voice: 0.11,
    perplexity: 0.11,
    depth: 0.04,
    structure: 0.03,
    semanticRepetition: 0.05,
    personalization: 0.06,
    paraphrase: 0.09,
    style: 0.02,
    questionAvoidance: 0.06,
    orthographicPerfection: 0.04,
  }, 'Booste la variation, le vocabulaire, la voix et la paraphrase. Réduit fortement la structure et la perfection.'),

  seo: buildProfile('seo', {
    burstiness: 0.09,
    vocabulary: 0.07,
    transition: 0.07,
    perfection: 0.07,
    voice: 0.04,
    perplexity: 0.13,
    depth: 0.09,
    structure: 0.14,
    semanticRepetition: 0.07,
    personalization: 0.02,
    paraphrase: 0.06,
    style: 0.06,
    questionAvoidance: 0.04,
    orthographicPerfection: 0.05,
  }, 'Booste la structure, la profondeur et la perfection. Réduit la voix et la personnalisation.'),

  technical: buildProfile('technical', {
    burstiness: 0.07,
    vocabulary: 0.11,
    transition: 0.09,
    perfection: 0.09,
    voice: 0.03,
    perplexity: 0.13,
    depth: 0.07,
    structure: 0.13,
    semanticRepetition: 0.05,
    personalization: 0.02,
    paraphrase: 0.06,
    style: 0.06,
    questionAvoidance: 0.05,
    orthographicPerfection: 0.04,
  }, 'Booste la perfection, la structure, le vocabulaire et la profondeur. Réduit fortement la voix et la personnalisation.'),
};

// ── Validation à l'import ───────────────────────────────────────────────

const COMPOSITE_IDS = new Set(Object.keys(DEFAULT_WEIGHTS));

for (const [mode, profile] of Object.entries(MODE_WEIGHT_PROFILES)) {
  // Vérifier que tous les IDs sont présents
  for (const id of COMPOSITE_IDS) {
    if (!(id in profile.weights)) {
      throw new Error(`[modeWeights] Mode "${mode}" manque la métrique "${id}"`);
    }
  }
  // Vérifier la somme
  const sum = Object.values(profile.weights).reduce((a, b) => a + b, 0);
  if (Math.abs(sum - 1.0) > 0.002) {
    throw new Error(`[modeWeights] Mode "${mode}" somme = ${sum} (attendu 1.0)`);
  }
}

// ── Interpolation Mode × Intensité ──────────────────────────────────

/**
 * Interpole entre les poids par défaut et les poids du mode
 * selon l'intensité (0-100).
 * - intensity = 0 → poids par défaut
 * - intensity = 100 → poids complets du mode
 */
export function getInterpolatedWeights(
  mode: HumanizeModeV2,
  intensity: number,
): Record<string, number> {
  const t = Math.max(0, Math.min(100, intensity)) / 100; // 0-1
  if (t === 0) return { ...DEFAULT_WEIGHTS };

  const profile = MODE_WEIGHT_PROFILES[mode];
  const weights: Record<string, number> = {};
  let sum = 0;

  for (const [metric, defaultW] of Object.entries(DEFAULT_WEIGHTS)) {
    const modeW = profile.weights[metric] ?? defaultW;
    // Interpolation linéaire
    const w = defaultW! * (1 - t) + modeW! * t;
    weights[metric] = Math.round(w * 1000) / 1000;
    sum += weights[metric]!;
  }

  // Normalisation exacte à 1.0
  if (sum > 0 && Math.abs(sum - 1) > 0.002) {
    for (const key of Object.keys(weights)) {
      weights[key] = Math.round((weights[key]! / sum) * 1000) / 1000;
    }
    const newSum = Object.values(weights).reduce((a, b) => a + b, 0);
    const diff = Math.round((1 - newSum) * 1000) / 1000;
    const maxKey = Object.entries(weights).sort((a, b) => b[1] - a[1])[0]![0];
    weights[maxKey] = Math.round((weights[maxKey]! + diff) * 1000) / 1000;
  }

  return weights;
}

/**
 * Retourne le profil de poids complet pour un mode donné (intensité 100%).
 */
export function getModeProfile(mode: HumanizeModeV2): ModeWeightProfile {
  return MODE_WEIGHT_PROFILES[mode];
}