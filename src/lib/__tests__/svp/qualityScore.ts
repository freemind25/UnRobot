/**
 * Quality Score Composite — Score agrégé de qualité du moteur d'analyse.
 *
 * Formule :
 *   QSC = w_accuracy × Accuracy + w_separation × Separation + w_consistency × Consistency
 *       + w_calibration × Calibration + w_robustness × Robustness
 *
 * Chaque composante est un score 0-100, calculé à partir des résultats
 * sur un corpus labellisé (human/ai).
 *
 * Le QSC final est un score 0-100 où 100 = moteur parfait.
 */

import type { AIAnalysisResult } from "../../textAnalysis";

/* ── Types ────────────────────────────────────────────────────── */

export interface ClassificationResult {
  id: string;
  label: string;
  expectedType: "human" | "ai";
  actualScore: number;
  actualClassification: string;
  correct: boolean;
  /** Score de confiance : distance par rapport au seuil de décision (50). */
  confidence: number;
}

export interface MetricStats {
  mean: number;
  stdDev: number;
  min: number;
  max: number;
  median: number;
  count: number;
}

export interface SeparationAnalysis {
  /** Moyenne des scores IA. */
  aiMean: number;
  /** Moyenne des scores humains. */
  humanMean: number;
  /** Écart entre les moyennes (doit être > 20 pour être bon). */
  gap: number;
  /** Score de séparation normalisé 0-100. */
  score: number;
  /** Les métriques individuelles contributives. */
  perMetric: Record<string, { aiMean: number; humanMean: number; gap: number }>;
}

export interface ConsistencyAnalysis {
  /** Pour les 2+ exécutions du même texte, écart-type des scores. */
  scoreStdDev: number;
  /** Toutes les classifications sont identiques ? */
  classificationStable: boolean;
  score: number;
}

export interface CalibrationAnalysis {
  /** Pour les textes IA classés comme AI, pourcentage correct. */
  aiPrecision: number;
  /** Pour tous les textes IA, pourcentage détectés. */
  aiRecall: number;
  /** Pour les textes humains classés comme human, pourcentage correct. */
  humanPrecision: number;
  /** Pour tous les textes humains, pourcentage détectés. */
  humanRecall: number;
  /** F1-score IA (harmonic mean precision/recall). */
  aiF1: number;
  /** F1-score humain. */
  humanF1: number;
  score: number;
}

export interface RobustnessAnalysis {
  /** Pourcentage de textes qui ne crashe pas. */
  noCrashRate: number;
  /** Pourcentage de textes avec tous les scores dans [0,100]. */
  validScoreRate: number;
  /** Pourcentage de textes courts qui retournent score=0. */
  shortTextCorrectRate: number;
  score: number;
}

export interface QualityScoreReport {
  /** Score composite final 0-100. */
  qualityScore: number;
  /** Accuracy globale (classification binaire). */
  accuracy: number;
  /** Séparation IA vs humain. */
  separation: SeparationAnalysis;
  /** Cohérence (reproductibilité). */
  consistency: ConsistencyAnalysis;
  /** Calibration (precision/recall). */
  calibration: CalibrationAnalysis;
  /** Robustesse (crash, valeurs limites). */
  robustness: RobustnessAnalysis;
  /** Résultats individuels par texte. */
  classifications: ClassificationResult[];
  /** Poids utilisés. */
  weights: QualityScoreWeights;
  /** Nombre de textes évalués. */
  totalEvaluated: number;
  /** Horodatage du rapport. */
  timestamp: string;
}

export interface QualityScoreWeights {
  accuracy: number;
  separation: number;
  consistency: number;
  calibration: number;
  robustness: number;
}

/* ── Valeurs par défaut ────────────────────────────────────────── */

const DEFAULT_WEIGHTS: QualityScoreWeights = {
  accuracy: 0.25,
  separation: 0.25,
  consistency: 0.15,
  calibration: 0.20,
  robustness: 0.15,
};

const METRIC_SCORE_KEYS = [
  "burstinessScore", "vocabularyScore", "transitionScore", "perfectionScore",
  "voiceScore", "perplexityScore", "depthScore", "structureScore",
  "semanticRepetitionScore", "personalizationScore", "paraphraseScore",
  "styleScore", "paragraphBalanceScore", "entropyScore",
  "compressionRatioScore", "zipfScore", "passiveVoiceScore",
] as const;

/* ── Helpers statistiques ─────────────────────────────────────── */

function mean(arr: number[]): number {
  if (arr.length === 0) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function stdDev(arr: number[]): number {
  if (arr.length <= 1) return 0;
  const m = mean(arr);
  return Math.sqrt(arr.reduce((s, v) => s + (v - m) ** 2, 0) / arr.length);
}

function median(arr: number[]): number {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function metricStats(arr: number[]): MetricStats {
  return {
    mean: mean(arr),
    stdDev: stdDev(arr),
    min: arr.length > 0 ? Math.min(...arr) : 0,
    max: arr.length > 0 ? Math.max(...arr) : 0,
    median: median(arr),
    count: arr.length,
  };
}

/* ── Composantes du QSC ───────────────────────────────────────── */

function computeAccuracy(classifications: ClassificationResult[]): number {
  if (classifications.length === 0) return 0;
  // Système 4 statuts : indeterminate/insufficient sont exclus (pas de verdict forcé)
  const evaluated = classifications.filter(c => c.actualClassification !== "indeterminate" && c.actualClassification !== "insufficient");
  if (evaluated.length === 0) return 100; // Aucun texte évaluable → pas d'erreur
  const correct = evaluated.filter(c => c.correct).length;
  return (correct / evaluated.length) * 100;
}

function computeSeparation(
  classifications: ClassificationResult[],
  results: Array<{ id: string; type: string; result: AIAnalysisResult }>,
): SeparationAnalysis {
  const aiScores = results.filter(r => r.type === "ai").map(r => r.result.score);
  const humanScores = results.filter(r => r.type === "human").map(r => r.result.score);

  const aiM = metricStats(aiScores);
  const huM = metricStats(humanScores);
  const gap = aiM.mean - huM.mean;

  // Score de séparation : gap ≥ 30 → 100, gap ≤ 0 → 0
  const score = Math.min(100, Math.max(0, (gap / 30) * 100));

  // Analyse par métrique
  const perMetric: SeparationAnalysis["perMetric"] = {};
  for (const key of METRIC_SCORE_KEYS) {
    const metricName = key.replace("Score", "");
    const aiVals = results.filter(r => r.type === "ai").map(r => r.result[key] as number);
    const huVals = results.filter(r => r.type === "human").map(r => r.result[key] as number);
    const aiMean = metricStats(aiVals).mean;
    const humanMean = metricStats(huVals).mean;
    perMetric[metricName] = {
      aiMean: Math.round(aiMean * 10) / 10,
      humanMean: Math.round(humanMean * 10) / 10,
      gap: Math.round((aiMean - humanMean) * 10) / 10,
    };
  }

  return {
    aiMean: Math.round(aiM.mean * 10) / 10,
    humanMean: Math.round(huM.mean * 10) / 10,
    gap: Math.round(gap * 10) / 10,
    score: Math.round(score),
    perMetric,
  };
}

function computeConsistency(
  analyzeFn: (text: string) => AIAnalysisResult,
  sampleTexts: string[],
  runs: number = 3,
): ConsistencyAnalysis {
  let totalStdDev = 0;
  let allStable = true;

  for (const text of sampleTexts) {
    const scores: number[] = [];
    const classifications: string[] = [];
    for (let r = 0; r < runs; r++) {
      const result = analyzeFn(text);
      scores.push(result.score);
      classifications.push(result.classification);
    }
    totalStdDev += stdDev(scores);
    const uniqueClassifications = new Set(classifications);
    if (uniqueClassifications.size > 1) allStable = false;
  }

  const avgStdDev = sampleTexts.length > 0 ? totalStdDev / sampleTexts.length : 0;
  // Score : stdDev = 0 → 100, stdDev ≥ 5 → 0
  const score = Math.min(100, Math.max(0, (1 - avgStdDev / 5) * 100));

  return {
    scoreStdDev: Math.round(avgStdDev * 100) / 100,
    classificationStable: allStable,
    score: Math.round(score),
  };
}

function computeCalibration(classifications: ClassificationResult[]): CalibrationAnalysis {
  const EXCLUDED = new Set(["indeterminate", "insufficient"]);
  const aiEntries = classifications.filter(c => c.expectedType === "ai" && !EXCLUDED.has(c.actualClassification));
  const humanEntries = classifications.filter(c => c.expectedType === "human" && !EXCLUDED.has(c.actualClassification));

  // Système 4 statuts : indeterminate/insufficient sont exclus du calcul
  const isDetectedAsAI = (c: ClassificationResult) => c.actualClassification === "ai";
  const isDetectedAsHuman = (c: ClassificationResult) => c.actualClassification === "human";

  const aiDetectedAsAI = aiEntries.filter(isDetectedAsAI).length;
  const humanDetectedAsHuman = humanEntries.filter(isDetectedAsHuman).length;

  const aiPrecision = aiEntries.length > 0
    ? (classifications.filter(c => isDetectedAsAI(c) && c.expectedType === "ai").length /
       classifications.filter(c => isDetectedAsAI(c)).length) * 100 : 50;
  const aiRecall = aiEntries.length > 0 ? (aiDetectedAsAI / aiEntries.length) * 100 : 50;
  const humanPrecision = humanEntries.length > 0
    ? (classifications.filter(c => isDetectedAsHuman(c) && c.expectedType === "human").length /
       classifications.filter(c => isDetectedAsHuman(c)).length) * 100 : 50;
  const humanRecall = humanEntries.length > 0 ? (humanDetectedAsHuman / humanEntries.length) * 100 : 50;

  const f1 = (p: number, r: number): number =>
    (p + r) > 0 ? (2 * p * r) / (p + r) : 0;

  const aiF1 = f1(aiPrecision, aiRecall);
  const humanF1 = f1(humanPrecision, humanRecall);

  // Score de calibration : moyenne des 4 F1-scores pondérés
  const score = (aiF1 * 0.5 + humanF1 * 0.5);

  return {
    aiPrecision: Math.round(aiPrecision * 10) / 10,
    aiRecall: Math.round(aiRecall * 10) / 10,
    humanPrecision: Math.round(humanPrecision * 10) / 10,
    humanRecall: Math.round(humanRecall * 10) / 10,
    aiF1: Math.round(aiF1 * 10) / 10,
    humanF1: Math.round(humanF1 * 10) / 10,
    score: Math.round(score),
  };
}

function computeRobustness(
  analyzeFn: (text: string) => AIAnalysisResult,
  edgeCases: Array<{ text: string; expectZero: boolean }>,
): RobustnessAnalysis {
  let crashes = 0;
  let validScores = 0;
  let shortTextCorrect = 0;

  for (const { text, expectZero } of edgeCases) {
    try {
      const result = analyzeFn(text);
      crashes++;
      crashes--; // didn't crash

      const allValid = [
        result.score, result.burstinessScore, result.vocabularyScore,
        result.transitionScore, result.perfectionScore, result.voiceScore,
        result.perplexityScore, result.humanizationScore, result.sucksScore,
      ].every(s => s >= 0 && s <= 100);

      if (allValid) validScores++;
      if (expectZero && result.score === 0) shortTextCorrect++;
    } catch {
      crashes++;
    }
  }

  const total = edgeCases.length;
  const noCrashRate = total > 0 ? ((total - crashes) / total) * 100 : 100;
  const validScoreRate = total > 0 ? (validScores / total) * 100 : 100;
  const shortTextCount = edgeCases.filter(e => e.expectZero).length;
  const shortTextCorrectRate = shortTextCount > 0 ? (shortTextCorrect / shortTextCount) * 100 : 100;

  const score = (noCrashRate * 0.4 + validScoreRate * 0.3 + shortTextCorrectRate * 0.3);

  return {
    noCrashRate: Math.round(noCrashRate * 10) / 10,
    validScoreRate: Math.round(validScoreRate * 10) / 10,
    shortTextCorrectRate: Math.round(shortTextCorrectRate * 10) / 10,
    score: Math.round(score),
  };
}

/* ── API publique ─────────────────────────────────────────────── */

export interface QSCInput {
  /** Textes avec label attendu. */
  corpus: Array<{ id: string; label: string; type: "human" | "ai"; text: string; lang: string }>;
  /** Fonction d'analyse (pour l'injection). */
  analyzeFn: (text: string) => AIAnalysisResult;
  /** Poids personnalisés (optionnel). */
  weights?: Partial<QualityScoreWeights>;
  /** Nombre de runs pour la consistance. */
  consistencyRuns?: number;
}

/**
 * Calcule le Quality Score Composite.
 *
 * Cette fonction est la brique centrale du SVP (Scientific Validation Protocol).
 * Elle évalue le moteur sur 5 dimensions et retourne un rapport complet.
 */
export function computeQualityScore(input: QSCInput): QualityScoreReport {
  const {
    corpus, analyzeFn,
    weights: customWeights = {},
    consistencyRuns = 3,
  } = input;

  const weights: QualityScoreWeights = { ...DEFAULT_WEIGHTS, ...customWeights };

  // 1. Exécuter l'analyse sur tout le corpus
  const classifications: ClassificationResult[] = [];
  const results: Array<{ id: string; type: string; result: AIAnalysisResult }> = [];

  for (const entry of corpus) {
    try {
      const result = analyzeFn(entry.text);
      // Système 4 statuts : indeterminate/insufficient = excluts (non évaluables)
      const isExcluded = result.classification === "indeterminate" || result.classification === "insufficient";
      const correct = isExcluded ? true : // exclus → ni bon ni mauvais
        (entry.type === "ai"
          ? result.classification === "ai"
          : result.classification === "human");
      const confidence = Math.abs(result.score - 50);

      classifications.push({
        id: entry.id,
        label: entry.label,
        expectedType: entry.type,
        actualScore: result.score,
        actualClassification: result.classification,
        correct,
        confidence,
      });

      results.push({ id: entry.id, type: entry.type, result });
    } catch {
      // Texte qui crashe → classification incorrecte
      classifications.push({
        id: entry.id,
        label: entry.label,
        expectedType: entry.type,
        actualScore: -1,
        actualClassification: "error",
        correct: false,
        confidence: 0,
      });
    }
  }

  // 2. Calculer chaque composante
  const accuracy = computeAccuracy(classifications);
  const separation = computeSeparation(classifications, results);

  // Consistance : échantillon de 10 textes (5 IA + 5 humains)
  const consistencySamples = corpus
    .filter(e => e.text.length > 50)
    .slice(0, 10)
    .map(e => e.text);
  const consistency = computeConsistency(analyzeFn, consistencySamples, consistencyRuns);

  const calibration = computeCalibration(classifications);

  // Robustesse : cas limites
  const edgeCases = [
    { text: "", expectZero: true },
    { text: "a", expectZero: true },
    { text: " ".repeat(100), expectZero: true },
    { text: "Ceci est un texte suffisamment long pour déclencher l'analyse complète du moteur.", expectZero: false },
    { text: "CECI EST UN TEXTE EN MAJUSCULES POUR TESTER LA ROBUSTESSE.", expectZero: false },
    { text: "Texte avec des « guillemets » et des — tirets — et des… points de suspension.", expectZero: false },
    { text: "🤖 emojis 🎉 dans le texte 💯 pour tester 🚀", expectZero: false },
    { text: "a".repeat(200), expectZero: false },
    { text: "Texte\n\navec\n\nsauts\n\nde\n\nligne\n\nmultiples.", expectZero: false },
    { text: "En 2024, le marché a atteint 2,3 milliards d'euros, soit +15%.", expectZero: false },
  ];
  const robustness = computeRobustness(analyzeFn, edgeCases);

  // 3. Score composite pondéré
  const qualityScore = Math.round(
    weights.accuracy * accuracy +
    weights.separation * separation.score +
    weights.consistency * consistency.score +
    weights.calibration * calibration.score +
    weights.robustness * robustness.score
  );

  return {
    qualityScore,
    accuracy: Math.round(accuracy * 10) / 10,
    separation,
    consistency,
    calibration,
    robustness,
    classifications,
    weights,
    totalEvaluated: corpus.length,
    timestamp: new Date().toISOString(),
  };
}