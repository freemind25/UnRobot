/**
 * Adaptive Humanization Module (PLI-03)
 *
 * Reads the AI analysis result and automatically selects the best
 * humanization intensity and mode based on the detected signals.
 */

import type { AIAnalysisResult } from './textAnalysis';

export interface AdaptiveHumanizationResult {
  /** The humanized text (same as input — actual humanization is done by the humanizer). */
  humanizedText: string;
  /** Auto-selected intensity. */
  selectedIntensity: 'light' | 'moderate' | 'aggressive';
  /** Auto-selected mode. */
  selectedMode: string;
  /** French explanation of why these params were chosen. */
  reasoning: string;
  /** Stats about the analysis that informed the decision. */
  stats: {
    score: number;
    dominantMetrics: string[];
    intensityReason: string;
    modeReason: string;
  };
}

/** Map V2 mode names to old mode names used by the humanizer. */
const MODE_MAP: Record<string, string> = {
  naturel: 'naturel',
  personnel: 'personnel',
  expert: 'expert',
  academique: 'academique',
  professionnel: 'professionnel',
};

/**
 * Determine the best intensity and mode based on analysis scores.
 *
 * Logic:
 * - score < 30 → "light" (already human-sounding)
 * - score 30-60 → "moderate"
 * - score > 60 → "aggressive"
 *
 * Mode selection based on which metrics are highest:
 * - transition high → "naturel"
 * - voice high → "personnel"
 * - perfection high → "naturel"
 * - depth high → "expert"
 * - vocabulary high → "naturel"
 */
export function adaptiveHumanize(
  text: string,
  analysis: AIAnalysisResult,
): AdaptiveHumanizationResult {
  const score = analysis.score;

  // ── Intensity selection ─────────────────────────────────────────
  let selectedIntensity: 'light' | 'moderate' | 'aggressive';
  let intensityReason: string;

  if (score < 30) {
    selectedIntensity = 'light';
    intensityReason = `Le score IA est faible (${score}/100), le texte sonne déjà naturellement. Une humanisation légère suffit pour parfaire le résultat.`;
  } else if (score <= 60) {
    selectedIntensity = 'moderate';
    intensityReason = `Le score IA est modéré (${score}/100), des signaux IA sont présents mais réversibles. Une humanisation modérée est recommandée.`;
  } else {
    selectedIntensity = 'aggressive';
    intensityReason = `Le score IA est élevé (${score}/100), de nombreux signaux IA sont détectés. Une humanisation poussée est nécessaire pour réduire significativement le score.`;
  }

  // ── Mode selection ──────────────────────────────────────────────
  // Find dominant metrics (only those with score > 40)
  const metricScores: [string, number][] = [
    ['transition', analysis.transitionScore],
    ['voice', analysis.voiceScore],
    ['perfection', analysis.perfectionScore],
    ['depth', analysis.depthScore],
    ['vocabulary', analysis.vocabularyScore],
    ['structure', analysis.structureScore],
    ['personalization', analysis.personalizationScore],
    ['paraphrase', analysis.paraphraseScore],
    ['burstiness', analysis.burstinessScore],
    ['semanticRepetition', analysis.semanticRepetitionScore],
    ['style', analysis.styleScore],
  ];

  // Sort by score descending
  const sorted = [...metricScores].sort((a, b) => b[1] - a[1]);
  const dominantMetrics = sorted.filter(([, s]) => s > 40).map(([id]) => id);

  let selectedMode: string;
  let modeReason: string;

  const topMetric = sorted[0]?.[0] ?? 'voice';
  const topScore = sorted[0]?.[1] ?? 0;

  // Mode selection logic
  if (analysis.transitionScore > 50 && analysis.transitionScore >= (analysis.voiceScore - 10)) {
    selectedMode = 'naturel';
    modeReason = `Le score de transitions mécaniques est élevé (${analysis.transitionScore}/100). Le mode "naturel" réduit les connecteurs logiques pour un style plus fluide.`;
  } else if (analysis.voiceScore > 40 && analysis.voiceScore >= (analysis.depthScore - 10)) {
    selectedMode = 'personnel';
    modeReason = `Le score de voix générique est élevé (${analysis.voiceScore}/100). Le mode "personnel" remplace les formulations passe-partout par des expressions plus individuelles.`;
  } else if (analysis.depthScore > 60) {
    selectedMode = 'expert';
    modeReason = `Le score de profondeur est élevé (${analysis.depthScore}/100), indiquant un manque de détails concrets. Le mode "expert" enrichit le contenu avec des exemples et données.`;
  } else if (analysis.vocabularyScore > 50) {
    selectedMode = 'naturel';
    modeReason = `Le score de diversité lexicale est élevé (${analysis.vocabularyScore}/100). Le mode "naturel" élargit le champ lexical de manière organique.`;
  } else if (analysis.perfectionScore > 50) {
    selectedMode = 'naturel';
    modeReason = `Le score de perfection est élevé (${analysis.perfectionScore}/100), indiquant un style trop lisse. Le mode "naturel" ajoute des marques d'oralité.`;
  } else {
    selectedMode = 'naturel';
    modeReason = `Aucun signal dominant spécifique. Le mode "naturel" offre la meilleure couverture générale pour réduire le score IA (${topMetric}: ${topScore}/100).`;
  }

  // Build the reasoning summary
  const reasoning = `${intensityReason} ${modeReason}`;

  return {
    humanizedText: text,
    selectedIntensity,
    selectedMode,
    reasoning,
    stats: {
      score,
      dominantMetrics,
      intensityReason,
      modeReason,
    },
  };
}