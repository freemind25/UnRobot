/**
 * UR-005 — Causal Explainer Engine
 *
 * Module d'explicabilité causale pour UnRobot.
 * Compare les scores à des distributions de référence (IA vs Humain),
 * génère des explications causales contextualisées et des recommandations
 * personnalisées basées sur le profil rédacteur.
 *
 * 100% local, aucun appel réseau.
 */

import type { AnalysisDetail } from "./textAnalysis";
import type { WriterProfile } from "./writerProfile";
import { knowledge } from "./knowledge/registry";

// ── Types publics ─────────────────────────────────────────────────────

/** Distribution statistique de référence pour une métrique. */
export interface MetricDistribution {
  mean: number;
  stdDev: number;
  p25: number;
  p50: number;
  p75: number;
  p95: number;
}

/** Contexte de score par rapport aux distributions. */
export interface ScoreContext {
  /** Percentile dans la distribution IA (0-100). */
  percentileAI: number;
  /** Percentile dans la distribution humaine (0-100). */
  percentileHuman: number;
  /** Label descriptif du positionnement. */
  distributionLabel: string;
}

// ── Distributions de référence ────────────────────────────────────────

/**
 * Distributions pour les 17 métriques, calibrées sur les caractéristiques
 * connues du texte IA vs texte humain.
 *
 * Convention : un score élevé = plus probablement IA (sauf depth/personnalisation
 * où la logique est inversée, mais les distributions restent cohérentes
 * avec les scores 0-100 produits par les modules LIC).
 */
const AI_DISTRIBUTIONS: Record<string, MetricDistribution> = {
  burstiness:        { mean: 78, stdDev: 10, p25: 72, p50: 80, p75: 88, p95: 95 },
  vocabulary:        { mean: 55, stdDev: 12, p25: 45, p50: 55, p75: 65, p95: 75 },
  transition:        { mean: 62, stdDev: 14, p25: 50, p50: 62, p75: 74, p95: 85 },
  perfection:        { mean: 88, stdDev: 8,  p25: 82, p50: 88, p75: 94, p95: 99 },
  voice:             { mean: 10, stdDev: 6,  p25: 5,  p50: 8,  p75: 14, p95: 22 },
  perplexity:        { mean: 52, stdDev: 15, p25: 40, p50: 52, p75: 64, p95: 80 },
  depth:             { mean: 62, stdDev: 14, p25: 50, p50: 62, p75: 74, p95: 85 },
  structure:         { mean: 65, stdDev: 12, p25: 55, p50: 65, p75: 75, p95: 85 },
  semanticRepetition:{ mean: 58, stdDev: 16, p25: 45, p50: 58, p75: 70, p95: 85 },
  personalization:   { mean: 68, stdDev: 12, p25: 58, p50: 68, p75: 78, p95: 88 },
  paraphrase:        { mean: 50, stdDev: 15, p25: 38, p50: 50, p75: 62, p95: 78 },
  style:             { mean: 55, stdDev: 13, p25: 44, p50: 55, p75: 66, p95: 78 },
  paragraphBalance:  { mean: 70, stdDev: 15, p25: 58, p50: 70, p75: 82, p95: 92 },
  entropy:           { mean: 48, stdDev: 14, p25: 36, p50: 48, p75: 60, p95: 72 },
  compressionRatio:  { mean: 52, stdDev: 13, p25: 42, p50: 52, p75: 62, p95: 75 },
  zipf:              { mean: 46, stdDev: 14, p25: 34, p50: 46, p75: 58, p95: 72 },
  passiveVoice:      { mean: 48, stdDev: 15, p25: 36, p50: 48, p75: 60, p95: 75 },
  forensics:         { mean: 60, stdDev: 14, p25: 48, p50: 60, p75: 72, p95: 85 },
  pattern:           { mean: 55, stdDev: 18, p25: 40, p50: 55, p75: 70, p95: 88 },
};

const HUMAN_DISTRIBUTIONS: Record<string, MetricDistribution> = {
  burstiness:        { mean: 18, stdDev: 10, p25: 10, p50: 16, p75: 25, p95: 38 },
  vocabulary:        { mean: 14, stdDev: 8,  p25: 8,  p50: 13, p75: 20, p95: 30 },
  transition:        { mean: 12, stdDev: 8,  p25: 6,  p50: 10, p75: 18, p95: 28 },
  perfection:        { mean: 42, stdDev: 18, p25: 28, p50: 40, p75: 55, p95: 72 },
  voice:             { mean: 35, stdDev: 14, p25: 24, p50: 34, p75: 45, p95: 58 },
  perplexity:        { mean: 22, stdDev: 12, p25: 12, p50: 20, p75: 30, p95: 45 },
  depth:             { mean: 22, stdDev: 12, p25: 12, p50: 20, p75: 30, p95: 42 },
  structure:         { mean: 22, stdDev: 10, p25: 14, p50: 20, p75: 28, p95: 40 },
  semanticRepetition:{ mean: 10, stdDev: 8,  p25: 4,  p50: 8,  p75: 14, p95: 25 },
  personalization:   { mean: 18, stdDev: 10, p25: 10, p50: 16, p75: 24, p95: 35 },
  paraphrase:        { mean: 10, stdDev: 7,  p25: 5,  p50: 9,  p75: 14, p95: 24 },
  style:             { mean: 22, stdDev: 10, p25: 14, p50: 20, p75: 28, p95: 40 },
  paragraphBalance:  { mean: 28, stdDev: 14, p25: 16, p50: 25, p75: 38, p95: 52 },
  entropy:           { mean: 20, stdDev: 10, p25: 12, p50: 18, p75: 26, p95: 38 },
  compressionRatio:  { mean: 22, stdDev: 10, p25: 14, p50: 20, p75: 28, p95: 40 },
  zipf:              { mean: 20, stdDev: 10, p25: 12, p50: 18, p75: 26, p95: 38 },
  passiveVoice:      { mean: 16, stdDev: 10, p25: 8,  p50: 14, p75: 22, p95: 35 },
  forensics:         { mean: 15, stdDev: 10, p25: 8,  p50: 12, p75: 20, p95: 32 },
  pattern:           { mean: 8,  stdDev: 8,  p25: 2,  p50: 5,  p75: 12, p95: 22 },
};

/** Distributions de secours pour les métriques inconnues. */
const FALLBACK_DISTRIBUTION: MetricDistribution = {
  mean: 50, stdDev: 20, p25: 30, p50: 50, p75: 70, p95: 90,
};

// ── Paires de métriques avec corrélation causale connue ───────────────

interface CausalLink {
  partner: string;
  /** Description de la relation quand les deux scores sont élevés. */
  combinedSignal: string;
  /** Score minimum du partenaire pour activer la référence croisée. */
  partnerMinScore: number;
}

const CAUSAL_LINKS: Record<string, CausalLink[]> = {
  burstiness: [
    { partner: "transition", combinedSignal: "une régularité des phrases couplée à des transitions mécaniques renforce fortement le signal IA", partnerMinScore: 40 },
    { partner: "perfection", combinedSignal: "la régularité des longueurs de phrases combinée à un texte trop parfait est caractéristique de la génération IA", partnerMinScore: 60 },
  ],
  transition: [
    { partner: "burstiness", combinedSignal: "des transitions mécaniques associées à une faible variation de phrases forment un patron IA typique", partnerMinScore: 50 },
    { partner: "paraphrase", combinedSignal: "les transitions logiques couplées à des paraphrases indicent une réécriture IA", partnerMinScore: 30 },
  ],
  perfection: [
    { partner: "voice", combinedSignal: "un texte parfait sans voix personnelle est quasiment impossible pour un humain", partnerMinScore: 20 },
    { partner: "burstiness", combinedSignal: "la perfection textuelle associée à des phrases uniformes est un marqueur fort de l'IA", partnerMinScore: 50 },
  ],
  voice: [
    { partner: "personalization", combinedSignal: "l'absence de voix personnelle et de personnalisation confirme un style impersonnel typique de l'IA", partnerMinScore: 40 },
  ],
  structure: [
    { partner: "paragraphBalance", combinedSignal: "une structure trop organisée et un équilibre parfait des paragraphes sont des signatures IA", partnerMinScore: 50 },
  ],
  vocabulary: [
    { partner: "depth", combinedSignal: "une pauvreté lexicale combinée à un manque de profondeur indique un contenu générique IA", partnerMinScore: 40 },
  ],
  semanticRepetition: [
    { partner: "transition", combinedSignal: "la répétition sémantique couplée à des transitions mécaniques suggère un remplissage IA", partnerMinScore: 40 },
  ],
  paraphrase: [
    { partner: "transition", combinedSignal: "des paraphrases typiques IA avec des transitions logiques excessives confirment une génération automatique", partnerMinScore: 40 },
  ],
  style: [
    { partner: "voice", combinedSignal: "un style générique sans voix personnelle est un indicateur fort de texte généré", partnerMinScore: 20 },
  ],
  punctuationRhythm: [
    { partner: "burstiness", combinedSignal: "la ponctuation uniforme couplée à des phrases régulières renforce le signal IA", partnerMinScore: 50 },
    { partner: "perfection", combinedSignal: "la ponctuation stéréotypée combinée à un texte trop parfait est caractéristique de l'IA", partnerMinScore: 60 },
  ],
  syntaxPreference: [
    { partner: "style", combinedSignal: "la syntaxe générique et répétitive associée à un style générique confirme l'origine IA", partnerMinScore: 40 },
    { partner: "voice", combinedSignal: "le sujet systématiquement en début de phrase couplé à l'absence de voix personnelle est un marqueur IA typique", partnerMinScore: 20 },
  ],
  clauseStructure: [
    { partner: "structure", combinedSignal: "la structure des clauses uniforme et organisée est un indicateur de texte généré automatiquement", partnerMinScore: 50 },
    { partner: "depth", combinedSignal: "des clauses simples et uniformes associées à un contenu superficiel renforcent le signal IA", partnerMinScore: 40 },
  ],
};

// ── Helpers internes ──────────────────────────────────────────────────

function getDistribution(id: string, group: "ai" | "human"): MetricDistribution {
  const dist = group === "ai" ? AI_DISTRIBUTIONS[id] : HUMAN_DISTRIBUTIONS[id];
  return dist ?? FALLBACK_DISTRIBUTION;
}

/**
 * Estime un percentile à partir d'un score et d'une distribution
 * en utilisant une interpolation linéaire entre les percentiles connus.
 */
function estimatePercentile(score: number, dist: MetricDistribution): number {
  const clamped = Math.max(0, Math.min(100, score));
  const points: [number, number][] = [
    [dist.p25, 25],
    [dist.p50, 50],
    [dist.p75, 75],
    [dist.p95, 95],
  ];

  if (clamped <= dist.p25) {
    // Extrapolation en dessous de p25
    if (dist.p25 <= 0) return 0;
    const ratio = clamped / dist.p25;
    return Math.max(0, Math.min(25, Math.round(ratio * 25)));
  }

  if (clamped >= dist.p95) {
    // Extrapolation au-dessus de p95
    if (dist.p95 >= 100) return 100;
    const ratio = (clamped - dist.p95) / (100 - dist.p95);
    return Math.min(100, Math.round(95 + ratio * 5));
  }

  // Interpolation linéaire entre les points connus
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    if (clamped >= x0 && clamped <= x1) {
      if (x1 === x0) return (y0 + y1) / 2;
      const t = (clamped - x0) / (x1 - x0);
      return Math.round(y0 + t * (y1 - y0));
    }
  }

  return 50; // fallback
}

function getMetricLabel(metricId: string): string {
  try {
    return knowledge.metric(metricId).label;
  } catch {
    return metricId;
  }
}

function percentileLabel(p: number): string {
  if (p >= 90) return "très élevé";
  if (p >= 75) return "élevé";
  if (p >= 50) return "supérieur à la médiane";
  if (p >= 25) return "dans la moyenne basse";
  if (p > 0) return "très faible";
  return "minimal";
}

// ── Fonctions publiques ───────────────────────────────────────────────

/**
 * Calcule le contexte statistique d'un score par rapport aux distributions
 * de référence IA et Humaine.
 */
export function computeScoreContext(metricId: string, score: number): ScoreContext {
  const aiDist = getDistribution(metricId, "ai");
  const humanDist = getDistribution(metricId, "human");

  const percentileAI = estimatePercentile(score, aiDist);
  const percentileHuman = estimatePercentile(score, humanDist);

  let distributionLabel: string;
  if (percentileAI >= 90 && percentileHuman >= 90) {
    distributionLabel = "atypique (élevé dans les deux distributions)";
  } else if (percentileAI < 10 && percentileHuman < 10) {
    distributionLabel = "atypique (faible dans les deux distributions)";
  } else if (percentileAI >= 25 && percentileHuman >= 50) {
    distributionLabel = "typique IA";
  } else if (percentileAI < 25 && percentileHuman < 50) {
    distributionLabel = "typique humain";
  } else {
    distributionLabel = "intermédiaire";
  }

  return { percentileAI, percentileHuman, distributionLabel };
}

/**
 * Génère une explication causale pour une métrique spécifique.
 *
 * Compare le score aux distributions de référence, identifie les
 * corrélations croisées avec d'autres métriques, et produit une
 * chaîne causale en français.
 */
export function generateCausalExplanation(
  metricId: string,
  score: number,
  allScores: Record<string, number>,
  classification: string,
): string {
  const label = getMetricLabel(metricId);
  const ctx = computeScoreContext(metricId, score);
  const parts: string[] = [];

  // Partie 1 : positionnement par rapport à la distribution IA
  parts.push(
    `Le score de ${label} (${score.toFixed(1)}) se situe au ${ctx.percentileAI}e percentile de la distribution IA (${percentileLabel(ctx.percentileAI)}), ` +
    `et au ${ctx.percentileHuman}e percentile de la distribution humaine.`,
  );

  // Partie 2 : étiquette de distribution
  if (ctx.distributionLabel === "typique IA") {
    parts.push(`Ce positionnement ${ctx.distributionLabel} suggère fortement une origine générative automatique pour cette métrique.`);
  } else if (ctx.distributionLabel === "typique humain") {
    parts.push(`Ce positionnement ${ctx.distributionLabel} est cohérent avec une écriture naturelle.`);
  } else if (ctx.distributionLabel.includes("atypique")) {
    parts.push(`Ce positionnement est ${ctx.distributionLabel}, ce qui nécessite une interprétation prudente.`);
  } else {
    parts.push(`Ce positionnement est ${ctx.distributionLabel}, ne permettant pas de conclure formellement.`);
  }

  // Partie 3 : corrélations croisées avec d'autres métriques
  const links = CAUSAL_LINKS[metricId];
  if (links) {
    for (const link of links) {
      const partnerScore = allScores[link.partner];
      if (partnerScore !== undefined && partnerScore >= link.partnerMinScore) {
        const partnerLabel = getMetricLabel(link.partner);
        parts.push(
          `Associé au score élevé de ${partnerLabel} (${partnerScore.toFixed(1)}), ${link.combinedSignal}.`,
        );
      }
    }
  }

  // Partie 4 : conclusion alignée avec la classification
  if (classification === "ai") {
    parts.push("L'ensemble de ces indices confirme la classification IA du texte.");
  } else if (classification === "human") {
    parts.push("Malgré certains signaux, l'ensemble des indices reste cohérent avec un texte humain.");
  } else if (classification === "indeterminate") {
    parts.push("Ces signaux mitigés justifient la classification indéterminée du texte.");
  }

  return parts.join(" ");
}

/**
 * Génère une recommandation personnalisée basée sur le profil rédacteur.
 * Si aucun profil n'est fourni, retourne une recommandation générique.
 */
export function generatePersonalizedRecommendation(
  detail: AnalysisDetail,
  writerProfile?: WriterProfile,
): string {
  const generic = detail.recommendation ?? `Réduisez le score de ${detail.category} en diversifiant votre écriture.`;

  if (!writerProfile) {
    return generic;
  }

  const metricId = detail.metricId ?? "";
  const profile = writerProfile;

  // Adaptations spécifiques par métrique
  if (metricId === "voice" || metricId === "personalization") {
    if (profile.metrics.firstPersonRate >= 0.3) {
      return `Votre style utilise naturellement la 1re personne (${(profile.metrics.firstPersonRate * 100).toFixed(0)}% de vos phrases). ` +
        `Intégrez davantage votre voix personnelle dans ce texte comme vous le faites habituellement.`;
    }
    return `D'après votre profil rédacteur, votre taux de marqueurs personnels habituel est de ${(profile.metrics.firstPersonRate * 100).toFixed(0)}% par phrase. ` +
      `Essayez d'approcher ce taux dans ce texte.`;
  }

  if (metricId === "burstiness" || metricId === "structure") {
    const profileStdDev = profile.metrics.sentenceLengthStdDev;
    if (profileStdDev > 5) {
      return `Votre écriture habituelle a une variation de longueur de phrases de ${profileStdDev.toFixed(1)} mots (écart-type). ` +
        `Alternez plus nettement les phrases longues et courtes pour retrouver votre rythme naturel.`;
    }
    return `Votre profil montre une variation de phrases de ${profileStdDev.toFixed(1)} mots. ` +
      `Variez davantage les longueurs de phrases dans ce texte.`;
  }

  if (metricId === "transition") {
    const favs = profile.favoriteTransitions;
    if (favs.length > 0) {
      return `Privilégiez vos transitions habituelles (${favs.slice(0, 3).join(", ")}) plutôt que les connecteurs logiques génériques détectés.`;
    }
    return generic;
  }

  if (metricId === "vocabulary") {
    const diversity = profile.metrics.lexicalDiversity;
    return `Votre diversité lexicale habituelle est de ${(diversity * 100).toFixed(0)}%. ` +
      `Enrichissez le vocabulaire de ce texte pour atteindre un niveau similaire.`;
  }

  if (metricId === "perfection") {
    const exclRate = profile.metrics.exclamationRate;
    if (exclRate > 0.05) {
      return `Votre style habituel utilise plus d'exclamations (${exclRate.toFixed(2)}/phrase). ` +
        `N'hésitez pas à ajouter de l'émotion et de l'oralité pour vous rapprocher de votre voix naturelle.`;
    }
    return `Votre profil rédacteur montre un style ${profile.metrics.contractionRate > 0.1 ? "contracté et familier" : "personnalisé"}. ` +
      `Adoptez ce ton dans ce texte pour le rendre plus authentique.`;
  }

  // Recommandation générique avec mention du profil
  return `${generic} (adapté à votre profil rédacteur)`;
}

/**
 * Enrichit un AnalysisDetail existant avec l'explication causale
 * et le contexte de score.
 *
 * Fonction drop-in : préserve tous les champs existants et ajoute
 * causalExplanation et scoreContext.
 */
/** Expose reference distributions for the calibration pipeline. */
export { AI_DISTRIBUTIONS, HUMAN_DISTRIBUTIONS };

export function enhanceExplanation(
  detail: AnalysisDetail,
  allScores: Record<string, number>,
  classification: string,
  writerProfile?: WriterProfile,
): AnalysisDetail {
  const metricId = detail.metricId ?? "unknown";
  const score = allScores[metricId] ?? 0;

  // Calculer le contexte de score
  const scoreContext = computeScoreContext(metricId, score);

  // Générer l'explication causale
  const causalExplanation = generateCausalExplanation(metricId, score, allScores, classification);

  // Générer la recommandation personnalisée
  const personalizedRecommendation = generatePersonalizedRecommendation(detail, writerProfile);

  return {
    ...detail,
    causalExplanation,
    scoreContext,
    recommendation: personalizedRecommendation,
  };
}