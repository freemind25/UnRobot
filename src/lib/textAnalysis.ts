/**
 * Moteur d'analyse IA — 100% local, sans dépendance React ni réseau.
 * Source unique de vérité partagée entre le hook UI, le worker et les tests.
 *
 * Ce fichier est l'orchestrateur : il construit le contexte, appelle les modules,
 * exécute le pattern engine, calcule le score composite + SUCKS,
 * et retourne le résultat complet.
 *
 * Sprint 5 PR2 : détails, checklist, SUCKS pilotés par le LIC.
 */

import { splitSentences } from "./utils";
import { clampScore as clamp } from "./utils";
import { detectHumanization, type HumanizationDetectionResult, type TextClassification } from "./humanizationDetector";
import { runAllModules, type AnalysisContext } from "./analysisRegistry";
import { AI_PATTERNS, type PatternDef } from "./patterns";
import { knowledge } from "./knowledge/registry";
import type { GlobalConfig } from "./knowledge/types";
import { runPatternEngine } from "./patternEngine";
import { runForensics, type ForensicsResult } from "./forensicsEngine";
import { getResearchWeights } from "./researchMode";
import { enhanceAnalysis, type GPTZeroEnhancement } from "./gptZeroInspired";

// ── Ré-exports pour compatibilité ────────────────────────────────────
export type { PatternDef } from "./patterns";
export { AI_PATTERNS } from "./patterns";
export { AI_PHRASES } from "./knowledge/phrases";
export { WEIGHTED_CONNECTORS } from "./knowledge/phrases";

// ── Types publics ─────────────────────────────────────────────────────

/** Contribution individuelle d'un module au score composite (wigolo-style transparency). */
export interface ModuleContribution {
  id: string;
  label: string;
  score: number;
  weight: number;
  /** score × weight — contribution réelle au score final */
  contribution: number;
}

export interface StyleFingerprint {
  sentenceLength: number;
  vocabularyDensity: number;
  connectorRate: number;
  repetitionRate: number;
  complexity: number;
  personalMarkers: number;
}

export interface AIAnalysisResult {
  score: number;
  perplexityScore: number;
  burstinessScore: number;
  transitionScore: number;
  perfectionScore: number;
  voiceScore: number;
  vocabularyScore: number;
  depthScore: number;
  structureScore: number;
  semanticRepetitionScore: number;
  personalizationScore: number;
  paraphraseScore: number;
  styleScore: number;
  paragraphBalanceScore: number;
  entropyScore: number;
  compressionRatioScore: number;
  zipfScore: number;
  passiveVoiceScore: number;
  /* ── Observation (poids 0 — aucun impact sur le score composite) ── */
  styleStabilityScore: number;
  identityConfidenceScore: number;
  styleDriftScore: number;
  questionAvoidanceScore: number;
  orthographicPerfectionScore: number;
  structuralRichnessScore: number;
  structuralUniformityScore: number;
  humanizationScore: number;
  sucksScore: number;
  patternCount: number;
  checklist: ChecklistItem[];
  details: AnalysisDetail[];
  styleFingerprint: StyleFingerprint;
  /* ── Forensics (Sprint 9) ── */
  forensicsScore: number;
  forensics: ForensicsResult | null;
  /* ── Modules 11-12 : Humanization Detection ── */
  classification: TextClassification;
  classificationLabel: string;
  humanizationDetection: HumanizationDetectionResult | null;
  /* ── GPTZero-inspired enhancements ── */
  gptZero: GPTZeroEnhancement | null;
}

export interface AnalysisDetail {
  metricId?: string;
  category: string;
  issue: string;
  severity: Severity;
  examples?: string[];
  suggestions?: string[];
  /* Phase 4 — Explainable AI */
  confidence?: number;
  impact?: "high" | "medium" | "low";
  explanation?: string;
  recommendation?: string;
  expectedGain?: string;
  location?: string;
  sentenceId?: number;
  /* Phase 4 — Explication causale (enrichissement via causalExplainer) */
  causalExplanation?: string;
  scoreContext?: {
    /** Percentile dans la distribution IA (0-100). */
    percentileAI: number;
    /** Percentile dans la distribution humaine (0-100). */
    percentileHuman: number;
    /** Label descriptif du positionnement. */
    distributionLabel: string;
  };
}

export interface ChecklistItem {
  label: string;
  passed: boolean;
}

export type Severity = "low" | "medium" | "high";

/** Longueur minimale (caractères) pour lancer une analyse significative. */
export const MIN_ANALYSIS_LENGTH = knowledge.global().minAnalysisLength;

// ── Phase 4 helpers ──────────────────────────────────────────────────

function computeConfidence(score: number, threshold: number): number {
  return Math.min(0.95, 0.5 + Math.abs(score - threshold) / (threshold * 2));
}

function severityToImpact(s: Severity): "high" | "medium" | "low" {
  return s;
}

const WHAT_IT_INDICATES: Record<string, string> = {
  burstiness: "une régularité anormale des longueurs de phrases, typique de la génération IA",
  vocabulary: "une pauvreté lexicale inhabituelle pour un texte humain naturel",
  transition: "une surutilisation de connecteurs logiques, signature fréquente de l'IA",
  perfection: "une symétrie et un équilibre excessifs, signes d'un texte généré",
  voice: "l'absence de marqueurs personnels et de prise de position de l'auteur",
  perplexity: "un profil de complexité textuelle atypique pour un humain",
  depth: "un manque de spécificité et de détails concrets dans le contenu",
  structure: "une structure paragraphique trop régulière et prévisible",
  semanticRepetition: "une répétition de contenu sémantique entre phrases consécutives",
  personalization: "un manque d'éléments personnels (opinions, anecdotes, pronoms)",
  paraphrase: "la présence de tours paraphrasés typiques des réécritures IA",
  style: "un style d'écriture générique et impersonnel",
  paragraphBalance: "un équilibre trop parfait entre les paragraphes",
  entropy: "une distribution de mots anormalement prévisible",
  compressionRatio: "une compressibilité inhabituelle suggérant un texte généré",
  zipf: "une distribution des fréquences de mots éloignée de la loi de Zipf naturelle",
  passiveVoice: "une utilisation excessive de la voix passive",
  pattern: "la présence de motifs linguistiques typiquement associés à la génération IA",
  questionAvoidance: "l'absence totale de questions, un comportement typique des systèmes IA qui ne posent jamais de questions à leur interlocuteur",
  orthographicPerfection: "une perfection orthographique absolue, sans aucune imperfection ni marqueur informel, caractéristique des textes générés par IA",
  structuralRichness: "l'uniformité structurelle du document — absence de listes, tableaux, formules et hiérarchie de titres, typique des textes IA qui sont composés presque exclusivement de paragraphes",
  structuralUniformity: "une régularité anormale de la structure : paragraphes de longueur similaire, espacement régulier des titres, et phrases de longueur uniforme, signatures typiques de la génération IA",
};

function buildExplanation(metricId: string, score: number, threshold: number): string {
  const label = (() => { try { return knowledge.metric(metricId).label; } catch { return metricId; } })();
  const indicates = WHAT_IT_INDICATES[metricId] ?? "un signal potentiel de génération IA";
  return `Le score de ${label} est de ${score.toFixed(1)}, dépassant le seuil de ${threshold}. Cela indique ${indicates}.`;
}

// ── Helpers ───────────────────────────────────────────────────────────


/**
 * Évalue les règles de détails LIC pour une métrique donnée.
 * Remplace les `if (score > X)` codés en dur.
 */
function evaluateDetails(
  metricId: string,
  score: number,
  data?: Record<string, number | string | boolean>,
): AnalysisDetail[] {
  const rules = knowledge.details(metricId);
  const results: AnalysisDetail[] = [];
  const maxEx = knowledge.global().maxExamples;

  for (const rule of rules) {
    const ctype = rule.conditionType ?? "score";
    let triggered = false;
    let severity = rule.severity;
    let issue = rule.issue;

    if (ctype === "score") {
      triggered = score >= rule.minScore;
    } else if (ctype === "dataBelow") {
      const val = Number(data?.[rule.conditionField ?? ""] ?? 0);
      triggered = val > 0 && val < rule.minScore;
    } else if (ctype === "dataAbove") {
      const val = Number(data?.[rule.conditionField ?? ""] ?? 0);
      if (val > 0) {
        triggered = true;
        if (rule.highThreshold !== undefined && val > rule.highThreshold) {
          severity = "high";
        }
      }
    }

    if (!triggered) continue;

    // Issue dynamique pour la répétition sémantique
    if (!issue && rule.conditionField === "pairs") {
      const pairs = Number(data?.["pairs"] ?? 0);
      issue = `${pairs} paire(s) de phrases consécutives avec contenu trop similaire`;
    }

    const detail: AnalysisDetail = {
      metricId: rule.metricId, category: rule.category, issue, severity, suggestions: rule.suggestions,
      confidence: Math.round(computeConfidence(score, rule.minScore) * 100),
      impact: severityToImpact(severity),
      explanation: buildExplanation(rule.metricId, score, rule.minScore),
      recommendation: rule.suggestions?.[0] ?? `Réduisez le score de ${rule.category} en diversifiant votre écriture.`,
      expectedGain: `-${Math.round(score * (knowledge.weight(rule.metricId) || 0))} pts`,
    };

    if (rule.examplesDataKey && data?.[rule.examplesDataKey]) {
      detail.examples = JSON.parse(String(data[rule.examplesDataKey])).slice(0, rule.maxExamples ?? maxEx);
    }

    results.push(detail);
  }

  return results;
}

// ── Reciprocal Rank Fusion (experiment behind feature flag) ─────────

/**
 * Reciprocal Rank Fusion — experiment behind feature flag.
 * Inspired by wigolo's "code beats model" philosophy:
 * combine rankings rather than raw scores for more robust detection.
 *
 * RRF formula: score(d) = Σ 1/(k + rank(d)) for each ranking
 * where k=60 (standard constant)
 */
function computeRRFScore(
  scoreMap: Record<string, number>,
  weightMap: Record<string, number>
): number {
  const K = 60;

  // Create ranking by weighted score (descending)
  const entries = Object.entries(scoreMap)
    .filter(([id]) => (weightMap[id] ?? 0) > 0)
    .map(([id, score]) => ({ id, score, weighted: score * (weightMap[id] ?? 0) }))
    .sort((a, b) => b.weighted - a.weighted);

  // RRF: sum of 1/(K + rank) for all modules
  // Higher score modules contribute more (lower rank number)
  let rrfSum = 0;
  for (let i = 0; i < entries.length; i++) {
    const rank = i + 1;
    const rrfScore = 1 / (K + rank);
    // Amplify by the weighted score to preserve magnitude
    rrfSum += rrfScore * entries[i].weighted;
  }

  // Normalize to 0-100 range
  // Max possible RRF happens when all modules score 100 with max weights
  const maxPossible = entries.length > 0
    ? entries.reduce((sum, _, i) => sum + (1 / (K + i + 1)) * 100 * Math.max(...Object.values(weightMap)), 0)
    : 1;

  return Math.round(Math.min(100, Math.max(0, (rrfSum / Math.max(maxPossible, 0.001)) * 100)));
}

// ── Orchestrateur principal ──────────────────────────────────────────

/** Analyse complète d'un texte. Pure, déterministe (hors aléatoire : aucun). */
/**
 * Modules exécutés par analyzeText, dans l'ordre HISTORIQUE des appels
 * (l'ordre détermine celui des `details`). `withData` reproduit exactement
 * l'appel historique à evaluateDetails : certaines entrées recevaient les
 * data du module, d'autres non. Les modules observation-only
 * (styleStability, identityConfidence, styleDrift) ne produisent PAS de
 * détails et leurs scores sont aliasés avec leurs défauts historiques (-1).
 */
const ANALYZE_MODULE_SPECS: readonly { id: string; withData: boolean }[] = [
  { id: "burstiness", withData: false },
  { id: "vocabulary", withData: true },
  { id: "transition", withData: true },
  { id: "perfection", withData: false },
  { id: "voice", withData: true },
  { id: "perplexity", withData: true },
  { id: "depth", withData: false },
  { id: "structure", withData: false },
  { id: "semanticRepetition", withData: true },
  { id: "personalization", withData: false },
  { id: "paraphrase", withData: false },
  { id: "style", withData: true },
  { id: "paragraphBalance", withData: false },
  { id: "entropy", withData: true },
  { id: "compressionRatio", withData: true },
  { id: "zipf", withData: true },
  { id: "passiveVoice", withData: true },
  { id: "questionAvoidance", withData: true },
  { id: "orthographicPerfection", withData: true },
  { id: "structuralRichness", withData: true },
  { id: "structuralUniformity", withData: true },
];

const ANALYZE_MODULE_IDS = ANALYZE_MODULE_SPECS.map((s) => s.id);

/** Entrées du score SUCKS (Spécifique, Unique, Clair, Simple, Sticky). */
export interface SucksInputs {
  depthScore: number;
  voiceScore: number;
  transitionScore: number;
  vocabularyScore: number;
  perfectionScore: number;
  digits: number;
  properNouns: number;
  avgLength: number;
  patternHits: Record<string, boolean>;
}

/**
 * Score SUCKS calculé à partir des dimensions du LIC.
 *
 * Les champs d'une dimension sont optionnels : un seuil absent rend la
 * comparaison toujours fausse (`Infinity`), un bonus ou une pénalité absent
 * vaut 0, et un drapeau absent ne correspond à aucun pattern. Ces défauts
 * neutres sont volontaires et testés : c'est ce qui remplace le `as` sur un
 * champ optionnel.
 */
export function computeSucksScore(
  inputs: SucksInputs,
  sucks: GlobalConfig["sucks"] = knowledge.global().sucks,
): number {
  const { depthScore, voiceScore, transitionScore, vocabularyScore, perfectionScore } = inputs;
  const { digits, properNouns, avgLength, patternHits } = inputs;

  const specific = clamp(
    100 - depthScore * sucks.specific.weight +
      (digits + properNouns > (sucks.specific.threshold ?? Infinity) ? (sucks.specific.bonus ?? 0) : 0),
  );
  const unique = clamp(
    100 - voiceScore * sucks.unique.weight -
      (patternHits[sucks.unique.flag ?? ""] ? (sucks.unique.penalty ?? 0) : 0),
  );
  const clear = clamp(
    100 - transitionScore * sucks.clear.weight -
      (patternHits[sucks.clear.flag ?? ""] ? (sucks.clear.penalty ?? 0) : 0),
  );
  const simple = clamp(
    100 - vocabularyScore * sucks.simple.weight -
      (avgLength > (sucks.simple.avgLengthThreshold ?? Infinity) ? (sucks.simple.penalty ?? 0) : 0),
  );
  const sticky = clamp(
    100 - perfectionScore * sucks.sticky.weight -
      (patternHits[sucks.sticky.flag ?? ""] ? (sucks.sticky.penalty ?? 0) : 0),
  );

  return clamp((specific + unique + clear + simple + sticky) / 5);
}

export function analyzeText(text: string): AIAnalysisResult {
  if (!text || text.length < MIN_ANALYSIS_LENGTH) {
    const emptyFingerprint: StyleFingerprint = { sentenceLength: 0, vocabularyDensity: 0, connectorRate: 0, repetitionRate: 0, complexity: 0, personalMarkers: 0 };
    return {
      score: 0,
      perplexityScore: 0,
      burstinessScore: 0,
      transitionScore: 0,
      perfectionScore: 0,
      voiceScore: 0,
      vocabularyScore: 0,
      depthScore: 0,
      structureScore: 0,
      semanticRepetitionScore: 0,
      personalizationScore: 0,
      paraphraseScore: 0,
      styleScore: 0,
      paragraphBalanceScore: 0,
      entropyScore: 0,
      compressionRatioScore: 0,
      zipfScore: 0,
      passiveVoiceScore: 0,
      questionAvoidanceScore: 0,
      orthographicPerfectionScore: 0,
      structuralRichnessScore: 0,
      structuralUniformityScore: 0,
      styleStabilityScore: 0,
      identityConfidenceScore: -1,
      styleDriftScore: -1,
      humanizationScore: 100,
      sucksScore: 0,
      patternCount: 0,
      checklist: [],
      details: [],
      styleFingerprint: emptyFingerprint,
      classification: "human",
      classificationLabel: "Texte trop court pour l'analyse",
      humanizationDetection: null,
      forensicsScore: 0,
      forensics: null,
      gptZero: null,
    };
  }

  // ── Contexte partagé ──────────────────────────────────────────────
  const sentences = splitSentences(text);
  const words = text.toLowerCase().match(/\b[\wàâäéèêëîïôöùûüçÀÂÄÉÈÊËÎÏÔÖÙÛÜÇ]+\b/gi) || [];
  const sentenceLengths = sentences.map((s) => s.trim().split(/\s+/).length);
  const wordFreq = new Map<string, number>();
  for (const w of words) wordFreq.set(w, (wordFreq.get(w) || 0) + 1);
  const uniqueWords = new Set(words);
  const ctx: AnalysisContext = { sentences, words, sentenceLengths, wordFreq, uniqueWords, textLength: text.length };

  // ── Modules d'analyse (exécution centralisée via le registre) ──────
  // Ordre des details et pattern data/no-data préservés à l'identique
  // (cf. ANALYZE_MODULE_SPECS) ; comportement historique inchangé.
  const { scores: moduleScores, data: moduleData } = runAllModules(text, ctx, ANALYZE_MODULE_IDS);
  const details: AnalysisDetail[] = [];
  for (const spec of ANALYZE_MODULE_SPECS) {
    details.push(
      ...evaluateDetails(spec.id, moduleScores.get(spec.id) ?? 0, spec.withData ? moduleData.get(spec.id) : undefined),
    );
  }

  // Alias des scores (noms historiques) — l'agrégation aval reste inchangée.
  const ms = (id: string, def = 0): number => moduleScores.get(id) ?? def;
  const burstinessScore = ms("burstiness");
  const vocabularyScore = ms("vocabulary");
  const transitionScore = ms("transition");
  const perfectionScore = ms("perfection");
  const voiceScore = ms("voice");
  const perplexityScore = ms("perplexity");
  const depthScore = ms("depth");
  const structureScore = ms("structure");
  const semanticRepetitionScore = ms("semanticRepetition");
  const personalizationScore = ms("personalization");
  const paraphraseScore = ms("paraphrase");
  const styleScore = ms("style");
  const paragraphBalanceScore = ms("paragraphBalance");
  const entropyScore = ms("entropy");
  const compressionRatioScore = ms("compressionRatio");
  const zipfScore = ms("zipf");
  const passiveVoiceScore = ms("passiveVoice");
  const questionAvoidanceScore = ms("questionAvoidance");
  const orthographicPerfectionScore = ms("orthographicPerfection");
  const structuralRichnessScore = ms("structuralRichness");
  const structuralUniformityScore = ms("structuralUniformity");
  const styleStabilityScore = ms("styleStability");
  const identityConfidenceScore = ms("identityConfidence", -1);
  const styleDriftScore = ms("styleDrift", -1);

  // Données ad hoc consommées par l'agrégation (extractions historiques).
  const avgLength = (moduleData.get("burstiness")?.avgLength as number) ?? 0;
  const digits = (moduleData.get("depth")?.digitCount as number) ?? 0;
  const properNouns = (moduleData.get("depth")?.properNounCount as number) ?? 0;
  const styleFingerprint: StyleFingerprint = JSON.parse((moduleData.get("style")?.fingerprint as string) ?? "{}");

  // ── Pattern Engine ────────────────────────────────────────────────
  const { patternCount, patternPoints, patternHits, details: patternDetails } = runPatternEngine(text, sentences);
  details.push(...patternDetails);

  // ── Score composite (poids via LIC) ────────────────────────────────
  const W = knowledge.compositeWeights();
  const RW = getResearchWeights();
  const effectiveWeights = RW ?? W;
  const weightedSubScores =
    burstinessScore * (effectiveWeights.burstiness ?? W.burstiness) +
    transitionScore * (effectiveWeights.transition ?? W.transition) +
    perfectionScore * (effectiveWeights.perfection ?? W.perfection) +
    voiceScore * (effectiveWeights.voice ?? W.voice) +
    perplexityScore * (effectiveWeights.perplexity ?? W.perplexity) +
    vocabularyScore * (effectiveWeights.vocabulary ?? W.vocabulary) +
    depthScore * (effectiveWeights.depth ?? W.depth) +
    structureScore * (effectiveWeights.structure ?? W.structure) +
    semanticRepetitionScore * (effectiveWeights.semanticRepetition ?? W.semanticRepetition) +
    personalizationScore * (effectiveWeights.personalization ?? W.personalization) +
    paraphraseScore * (effectiveWeights.paraphrase ?? W.paraphrase) +
    styleScore * (effectiveWeights.style ?? W.style) +
    questionAvoidanceScore * (effectiveWeights.questionAvoidance ?? W.questionAvoidance) +
    orthographicPerfectionScore * (effectiveWeights.orthographicPerfection ?? W.orthographicPerfection);

  const maxPP = knowledge.global().maxPatternPoints;

  // RRF experiment (behind feature flag "rrf-fusion")
  const useRRF = (() => {
    try {
      const flags = JSON.parse(localStorage.getItem('unrobot-feature-flags') || '[]');
      return flags.some((f: any) => f.id === 'rrf-fusion' && f.enabled);
    } catch { return false; }
  })();

  let score: number;

  if (useRRF) {
    const rawScoreMap: Record<string, number> = {
      burstiness: burstinessScore,
      transition: transitionScore,
      perfection: perfectionScore,
      voice: voiceScore,
      perplexity: perplexityScore,
      vocabulary: vocabularyScore,
      depth: depthScore,
      structure: structureScore,
      semanticRepetition: semanticRepetitionScore,
      personalization: personalizationScore,
      paraphrase: paraphraseScore,
      style: styleScore,
      questionAvoidance: questionAvoidanceScore,
      orthographicPerfection: orthographicPerfectionScore,
    };
    const rrfBase = computeRRFScore(rawScoreMap, effectiveWeights);
    score = clamp(rrfBase + Math.min(maxPP, patternPoints));
  } else {
    score = clamp(weightedSubScores + Math.min(maxPP, patternPoints));
  }
  const humanizationScore = clamp(100 - score);

  // ── Score SUCKS (config via LIC) ───────────────────────────────────
  const sucksScore = computeSucksScore({
    depthScore,
    voiceScore,
    transitionScore,
    vocabularyScore,
    perfectionScore,
    digits,
    properNouns,
    avgLength,
    patternHits,
  });

  // ── Checklist (règles via LIC) ──────────────────────────────────────
  const scoreMap: Record<string, number> = {
    burstiness: burstinessScore,
    vocabulary: vocabularyScore,
    transition: transitionScore,
    perfection: perfectionScore,
    voice: voiceScore,
    perplexity: perplexityScore,
    depth: depthScore,
    structure: structureScore,
    semanticRepetition: semanticRepetitionScore,
    personalization: personalizationScore,
    paraphrase: paraphraseScore,
    style: styleScore,
    questionAvoidance: questionAvoidanceScore,
    orthographicPerfection: orthographicPerfectionScore,
    structuralRichness: structuralRichnessScore,
    structuralUniformity: structuralUniformityScore,
    sucks: sucksScore,
  };

  const checklist: ChecklistItem[] = knowledge.resolvedChecklist().map((rule) => {
    if (rule.type === "pattern") {
      return { label: rule.label, passed: !patternHits[rule.patternFlag] };
    }
    const val = scoreMap[rule.scoreMetric] ?? 0;
    if (rule.comparison === ">") return { label: rule.label, passed: val > rule.value };
    return { label: rule.label, passed: val < rule.value };
  });

  // ── Humanization Detection (pass pre-computed context to avoid re-parsing) ─────────────────────────────────────────
  const humanizationDetection = detectHumanization(text, score, { sentences, words });

  // ── Forensics (pass pre-computed context to avoid re-parsing) ───────────────────────────────────
  const forensics = runForensics(text, { sentences, words });

  // ── GPTZero-inspired enhancements ──────────────────────────────────
  const gptZero = text.length >= MIN_ANALYSIS_LENGTH ? enhanceAnalysis(text, score) : null;

  return {
    score,
    perplexityScore,
    burstinessScore,
    transitionScore,
    perfectionScore,
    voiceScore,
    vocabularyScore,
    depthScore,
    structureScore,
    semanticRepetitionScore,
    personalizationScore,
    paraphraseScore,
    styleScore,
    questionAvoidanceScore,
    orthographicPerfectionScore,
    structuralRichnessScore,
    structuralUniformityScore,
    paragraphBalanceScore,
    entropyScore,
    compressionRatioScore,
    zipfScore,
    passiveVoiceScore,
    styleStabilityScore,
    identityConfidenceScore,
    styleDriftScore,
    humanizationScore,
    sucksScore,
    patternCount,
    checklist,
    details,
    styleFingerprint,
    classification: humanizationDetection.classification,
    classificationLabel: humanizationDetection.classificationLabel,
    humanizationDetection,
    forensicsScore: forensics.score,
    forensics,
    gptZero,
  };
}

/**
 * Calcule la contribution de chaque module au score composite.
 * Inspire de wigolo : chaque resultat porte un score decompose.
 * Appelable separement pour alimenter le rapport PDF.
 */
export function computeModuleContributions(result: AIAnalysisResult): ModuleContribution[] {
  const W = knowledge.compositeWeights();
  const RW = getResearchWeights();
  const effectiveWeights = RW ?? W;

  const entries: [string, number, number, string][] = [
    ["burstiness", result.burstinessScore, effectiveWeights.burstiness ?? W.burstiness, "Burstiness"],
    ["transition", result.transitionScore, effectiveWeights.transition ?? W.transition, "Transitions"],
    ["perfection", result.perfectionScore, effectiveWeights.perfection ?? W.perfection, "Perfection"],
    ["voice", result.voiceScore, effectiveWeights.voice ?? W.voice, "Voix generique"],
    ["perplexity", result.perplexityScore, effectiveWeights.perplexity ?? W.perplexity, "Perplexite"],
    ["vocabulary", result.vocabularyScore, effectiveWeights.vocabulary ?? W.vocabulary, "Vocabulaire"],
    ["depth", result.depthScore, effectiveWeights.depth ?? W.depth, "Profondeur"],
    ["structure", result.structureScore, effectiveWeights.structure ?? W.structure, "Structure IA"],
    ["semanticRepetition", result.semanticRepetitionScore, effectiveWeights.semanticRepetition ?? W.semanticRepetition, "Rep. semantique"],
    ["personalization", result.personalizationScore, effectiveWeights.personalization ?? W.personalization, "Personnalisation"],
    ["paraphrase", result.paraphraseScore, effectiveWeights.paraphrase ?? W.paraphrase, "Paraphrase IA"],
    ["style", result.styleScore, effectiveWeights.style ?? W.style, "Style"],
    ["questionAvoidance", result.questionAvoidanceScore, effectiveWeights.questionAvoidance ?? W.questionAvoidance, "Evitement questions"],
    ["orthographicPerfection", result.orthographicPerfectionScore, effectiveWeights.orthographicPerfection ?? W.orthographicPerfection, "Perfection ortho."],
  ];

  return entries.map(([id, score, weight, label]) => ({
    id,
    label,
    score: Math.round(score),
    weight,
    contribution: Math.round(score * weight * 10) / 10,
  }));
}