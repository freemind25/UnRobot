/**
 * Linguistic Intelligence Core (LIC) — Preuves et règles.
 *
 * Contient les règles de détails, la checklist SUCKS,
 * la configuration SUCKS et les paramètres du Pattern Engine.
 *
 * Sprint 5 — Phase 0.
 */

import type { DetailRule, ChecklistRule, SucksDimension, PatternEngineConfig, GlobalConfig, ForensicsConfig } from "./types";

// ── Règles de détails (rapport) ──────────────────────────────────────
// Chaque règle déclenche un détail quand le score (ou un champ data)
// dépasse le seuil défini.

export const DETAIL_RULES: DetailRule[] = [
  {
    metricId: "burstiness",
    minScore: 70,
    severity: "high",
    category: "Burstiness",
    issue: "Longueur de phrases trop uniforme (typique de l'IA)",
    suggestions: ["Variez la longueur des phrases : alternez phrases courtes et longues."],
  },
  {
    metricId: "vocabulary",
    conditionType: "dataBelow",
    conditionField: "ttr",
    minScore: 40,
    severity: "medium",
    category: "Vocabulaire",
    issue: "Diversité lexicale faible, vocabulaire répétitif",
    suggestions: ["Introduisez des synonymes et élargissez votre champ lexical."],
  },
  {
    metricId: "transition",
    minScore: 45,
    severity: "medium",
    category: "Transitions",
    issue: "Connecteurs logiques trop fréquents",
    maxExamples: 6,
    examplesDataKey: "transFoundJson",
    suggestions: ["Réduisez les connecteurs logiques, laissez le sens émerger naturellement."],
  },
  {
    metricId: "perfection",
    minScore: 80,
    severity: "low",
    category: "Perfection",
    issue: "Style trop lisse, aucune marque d'oralité",
    suggestions: ["Ajoutez des marques d'oralité : tournures familières, ruptures de ton."],
  },
  {
    metricId: "voice",
    minScore: 40,
    severity: "high",
    category: "Voix générique",
    issue: "Formulations passe-partout caractéristiques de l'IA",
    maxExamples: 6,
    examplesDataKey: "foundJson",
    suggestions: ["Remplacez les formules passe-partout par des expressions personnelles."],
  },
  {
    metricId: "depth",
    minScore: 85,
    severity: "low",
    category: "Profondeur",
    issue: "Peu de détails concrets (chiffres, noms, exemples)",
    suggestions: ["Ajoutez des exemples concrets, des chiffres, des noms propres."],
  },
  {
    metricId: "structure",
    minScore: 50,
    severity: "high",
    category: "Structure IA",
    issue: "Structure trop parfaite, symétrie excessive ou énumération rigide",
    suggestions: ["Brisez la symétrie : variez la taille des paragraphes et sections."],
  },
  {
    metricId: "structure",
    minScore: 25,
    severity: "medium",
    category: "Structure IA",
    issue: "Certaines marques de structure artificielle détectées",
    suggestions: ["Adoucissez la structure, évitez les énumérations trop rigides."],
  },
  {
    metricId: "semanticRepetition",
    conditionType: "dataAbove",
    conditionField: "pairs",
    minScore: 0,
    severity: "medium",
    category: "Répétition sémantique",
    issue: "",  // Construit dynamiquement avec le nombre de paires
    highThreshold: 2,
    suggestions: ["Reformulez les idées similaires de manière plus distincte."],
  },
  {
    metricId: "personalization",
    minScore: 80,
    severity: "high",
    category: "Personnalisation",
    issue: "Absence de marques de personnalisation",
    suggestions: ["Intégrez des pronoms personnels, anecdotes ou opinions."],
  },
  {
    metricId: "personalization",
    minScore: 60,
    severity: "medium",
    category: "Personnalisation",
    issue: "Peu de marques de personnalisation détectées",
    suggestions: ["Ajoutez quelques marques de subjectivité ou d'expérience."],
  },
  {
    metricId: "paraphrase",
    minScore: 50,
    severity: "high",
    category: "Paraphrase IA",
    issue: "Reformulations artificielles détectées",
    suggestions: ["Réécrivez directement sans reformuler artificiellement."],
  },
  {
    metricId: "paraphrase",
    minScore: 25,
    severity: "low",
    category: "Paraphrase IA",
    issue: "Quelques signaux de paraphrase artificielle",
    suggestions: ["Simplifiez les reformulations qui sonnent artificielles."],
  },
  {
    metricId: "paragraphBalance",
    minScore: 80,
    severity: "high",
    category: "Équilibre paragraphes",
    issue: "Paragraphes de taille trop uniforme (symétrie suspecte)",
    suggestions: ["Variez significativement la longueur des paragraphes."],
  },
  {
    metricId: "paragraphBalance",
    minScore: 60,
    severity: "medium",
    category: "Équilibre paragraphes",
    issue: "Paragraphes de taille trop uniforme (symétrie suspecte)",
    suggestions: ["Rendez les paragraphes de tailles plus irrégulières."],
  },
  {
    metricId: "entropy",
    minScore: 80,
    severity: "high",
    category: "Entropie lexicale",
    issue: "Distribution des mots trop prévisible (faible entropie)",
    suggestions: ["Diversifiez votre vocabulaire pour augmenter l'imprévisibilité du texte."],
  },
  {
    metricId: "perplexity",
    minScore: 70,
    severity: "high",
    category: "Perplexité",
    issue: "Trop de mots très courants, texte prévisible",
    suggestions: ["Introduisez des termes moins communs pour rendre le texte moins prévisible."],
  },
  {
    metricId: "compressionRatio",
    minScore: 75,
    severity: "high",
    category: "Ratio de compression",
    issue: "N-grammes trop redondants (texte très compressible)",
    suggestions: ["Variez vos tournures pour réduire la redondance des expressions."],
  },
  {
    metricId: "zipf",
    minScore: 85,
    severity: "high",
    category: "Loi de Zipf",
    issue: "Distribution des mots suit trop parfaitement la loi de Zipf",
    suggestions: ["Introduisez des mots rares ou inattendus pour briser la régularité."],
  },
  {
    metricId: "passiveVoice",
    minScore: 60,
    severity: "medium",
    category: "Voix passive",
    issue: "Taux de constructions passives élevé",
    suggestions: ["Privilégiez la voix active pour un style plus direct et personnel."],
  },
  {
    metricId: "style",
    minScore: 60,
    severity: "high",
    category: "Style LLM",
    issue: "Empreinte de style typique d'un modèle de langage",
    suggestions: ["Personnalisez votre style avec des tournures originales et moins génériques."],
  },
];

// ── Règles de checklist ──────────────────────────────────────────────

export const CHECKLIST_RULES: ChecklistRule[] = [
  { label: "Aucune construction corrélative", type: "pattern", patternFlag: "Construction corrélative" },
  { label: "Pas de langage hésitant", type: "pattern", patternFlag: "Langage hésitant" },
  { label: "Pas de voix passive", type: "pattern", patternFlag: "Voix passive" },
  { label: "Pas de phrases rhétoriques interdites", type: "pattern", patternFlag: "Phrases rhétoriques interdites" },
  { label: "Score SUCKS > 70", type: "score", scoreMetric: "sucks", comparison: ">", value: 70 },
  { label: "Variété de longueur des phrases", type: "score", scoreMetric: "burstiness", comparison: "<", value: 70 },
  { label: "Pas de répétition sémantique", type: "score", scoreMetric: "semanticRepetition", comparison: "<", value: 30 },
  { label: "Personnalisation présente", type: "score", scoreMetric: "personalization", comparison: "<", value: 70 },
  { label: "Structure naturelle", type: "score", scoreMetric: "structure", comparison: "<", value: 40 },
];

// ── Configuration SUCKS ──────────────────────────────────────────────

export const SUCKS_CONFIG: Record<string, SucksDimension> = {
  specific: {
    weight: 0.6,
    bonus: 25,
    threshold: 3,
    field: "depth",
  },
  unique: {
    weight: 0.7,
    penalty: 25,
    flag: "Langage vague",
    field: "voice",
  },
  clear: {
    weight: 0.5,
    penalty: 25,
    flag: "Jargon corporate",
    field: "transition",
  },
  simple: {
    weight: 0.4,
    penalty: 25,
    avgLengthThreshold: 25,
    field: "vocabulary",
  },
  sticky: {
    weight: 0.5,
    penalty: 20,
    flag: "Phrases rhétoriques interdites",
    field: "perfection",
  },
};

// ── Configuration Pattern Engine ─────────────────────────────────────

export const PATTERN_ENGINE_CONFIG: PatternEngineConfig = {
  staccatoMinWords: 5,
  staccatoRunLength: 3,
  staccatoPointsPerHit: 5,
};

// ── Configuration Forensics (Sprint 9) ─────────────────────────────────

export const FORENSICS_CONFIG: ForensicsConfig = {
  globalThreshold: 35,
  indicators: {
    punctuationUniformity: {
      threshold: 65,
      weight: 0.8,
      params: { windowSize: 3, maxPerSentence: 2 },
    },
    sentenceStartDiversity: {
      threshold: 60,
      weight: 1.0,
      params: { minSentences: 5, maxSameStart: 0.3 },
    },
    wordLengthVariance: {
      threshold: 55,
      weight: 0.6,
      params: { targetCV: 0.45, tolerance: 0.15 },
    },
    paragraphOpeningUniformity: {
      threshold: 60,
      weight: 0.7,
      params: { minParagraphs: 3, maxSamePattern: 0.4 },
    },
    conjunctionDensity: {
      threshold: 70,
      weight: 0.9,
      params: { maxRate: 0.08, highRate: 0.12 },
    },
    humanizerConnectorTraces: {
      threshold: 50,
      weight: 1.0,
      params: { maxTraces: 2, densityThreshold: 0.015 },
    },
    phraseLengthClusters: {
      threshold: 60,
      weight: 0.7,
      params: { maxClusterRatio: 0.5, minClusterSize: 3 },
    },
    abstractVsConcreteRatio: {
      threshold: 55,
      weight: 0.5,
      params: { maxAbstractRatio: 0.65, minConcreteMarkers: 2 },
    },
  },
};

// ── Configuration globale ────────────────────────────────────────────

export const GLOBAL_CONFIG: GlobalConfig = {
  maxPatternPoints: 30,
  minAnalysisLength: 50,
  maxExamples: 6,
  sucks: SUCKS_CONFIG,
  patternEngine: PATTERN_ENGINE_CONFIG,
  colorThresholds: [
    { min: 70, color: "#dc2626" },
    { min: 45, color: "#f59e0b" },
    { min: 0, color: "#16a34a" },
  ],
};