/**
 * Linguistic Intelligence Core (LIC) — Types.
 *
 * Toute la connaissance linguistique d'UnRobot est typée ici.
 * Aucune valeur métier (seuil, poids, recommandation) ne doit être
 * codée en dur dans les algorithmes — elle réside dans le LIC.
 *
 * Sprint 5 — Phase 0.
 */

/** Configuration complète d'une métrique. */
export interface MetricConfig {
  /** Identifiant unique (ex: "burstiness", "entropy"). */
  id: string;
  /** Label lisible en français. */
  label: string;
  /** Poids dans le score composite (0-1). */
  weight: number;
  /** Mode-specific weight overrides (e.g. { academic: 0.20, creative: 0.05 }). */
  modeWeights?: Record<string, number>;
  /** Multiplicateur pour convertir une valeur brute en score 0-100. */
  multiplier?: number;
  /** Nombre minimum de mots pour exécuter la métrique. */
  minWords?: number;
  /** Nombre minimum de phrases. */
  minSentences?: number;
  /** Nombre minimum de mots uniques. */
  minUniqueWords?: number;
  /** Seuils nommés (ex: { cvLow: 0.15, cvMid: 0.25 }). */
  thresholds?: Record<string, number>;
  /** Paramètres nommés (ex: { betweenWeight: 0.7, withinWeight: 0.3 }). */
  params?: Record<string, number>;
}

/** Type de condition pour une règle de détail. */
export type DetailConditionType = "score" | "dataAbove" | "dataBelow";

/** Règle de déclenchement d'un détail dans le rapport. */
export interface DetailRule {
  /** Identifiant de la métrique concernée. */
  metricId: string;
  /** Type de condition (défaut : "score"). */
  conditionType?: DetailConditionType;
  /**
   * Seuil principal.
   * - conditionType="score" : score >= minScore déclenche
   * - conditionType="dataBelow" : data[field] < minScore déclenche
   */
  minScore: number;
  /** Sévérité du détail (par défaut). */
  severity: "low" | "medium" | "high";
  /** Catégorie affichée dans le rapport. */
  category: string;
  /** Description du problème détecté. */
  issue: string;
  /** Nombre maximum d'exemples à afficher (0 = pas d'exemples). */
  maxExamples?: number;
  /** Clé dans `data` du module pour les exemples (ex: "transFoundJson"). */
  examplesDataKey?: string;
  /**
   * Pour les règles basées sur un champ data (pas le score).
   * Requis quand conditionType != "score".
   */
  conditionField?: string;
  /**
   * Seuil secondaire pour basculer en sévérité haute.
   * - "dataAbove" : data[field] > highThreshold → high
   * - "dataBelow" : inutilisé
   */
  highThreshold?: number;
  /** Suggestions de correction affichées dans le rapport. */
  suggestions?: string[];
}

/** Règle de checklist. */
export interface ChecklistRule {
  /** Label affiché dans la checklist. */
  label: string;
  /** Type de vérification. */
  type: "pattern" | "score";
  /** Pour type="pattern" : clé dans patternHits à vérifier (doit être false). */
  patternFlag?: string;
  /** Pour type="score" : identifiant de la métrique. */
  scoreMetric?: string;
  /** Pour type="score" : opérateur de comparaison. */
  comparison?: ">" | "<";
  /** Pour type="score" : valeur de seuil. */
  value?: number;
}

/**
 * Règle de checklist résolue : la variante garantit ses champs. `patternFlag`
 * existe pour `type="pattern"`, `scoreMetric`/`comparison`/`value` pour
 * `type="score"`. Voir `knowledge.resolvedChecklist()`.
 */
export type ResolvedChecklistRule =
  | { label: string; type: "pattern"; patternFlag: string }
  | { label: string; type: "score"; scoreMetric: string; comparison: ">" | "<"; value: number };

/** Configuration d'une dimension SUCKS. */
export interface SucksDimension {
  weight: number;
  bonus?: number;
  penalty?: number;
  threshold?: number;
  flag?: string;
  avgLengthThreshold?: number;
  field: string;
}

/** Configuration du Pattern Engine. */
export interface PatternEngineConfig {
  /** Nombre max de mots dans une phrase staccato. */
  staccatoMinWords: number;
  /** Nombre de phrases consécutives pour déclencher. */
  staccatoRunLength: number;
  /** Points par hit staccato. */
  staccatoPointsPerHit: number;
}

/* ── Forensics (Sprint 9) ──────────────────────────────────── */

/** Indicateur forensique avec contexte textuel. */
export interface ForensicIndicator {
  /** Identifiant unique (ex: "punctuationUniformity"). */
  id: string;
  /** Catégorie de l'indicateur. */
  category: "rhythm" | "vocabulary" | "structure" | "punctuation" | "humanization_traces";
  /** Label lisible. */
  label: string;
  /** Valeur calculée (0-100, 100 = suspect). */
  value: number;
  /** Seuil au-dessus duquel l'indicateur est suspect. */
  threshold: number;
  /** Description de ce que l'indicateur mesure. */
  description: string;
  /** Si déclenché : explication du signal détecté. */
  explanation?: string;
  /** Fragments de texte pertinents (max 4). */
  evidence?: string[];
}

/** Configuration d'un indicateur forensique. */
export interface ForensicIndicatorConfig {
  /** Seuil de suspicion (0-100). */
  threshold: number;
  /** Poids dans le score forensique global. */
  weight: number;
  /** Paramètres spécifiques à l'indicateur. */
  params: Record<string, number>;
}

/** Configuration complète du moteur forensique. */
export interface ForensicsConfig {
  /** Seuil global pour déclencher le rapport forensique (0-100). */
  globalThreshold: number;
  /** Configs individuelles par indicateur. */
  indicators: Record<string, ForensicIndicatorConfig>;
}

/* ── Suggested Fix Engine (Sprint 10) ───────────────────────────── */

/** Fix suggéré pour un détail d'analyse. */
export interface SuggestedFix {
  /** Identifiant du détail ciblé. */
  detailId: string;
  /** Catégorie du détail. */
  category: string;
  /** Priorité du fix (1 = la plus haute). */
  priority: number;
  /** Description courte du problème. */
  problem: string;
  /** Explication détaillée du problème. */
  explanation: string;
  /** Liste de suggestions concrètes (ordonnées par efficacité). */
  suggestions: string[];
  /** Exemples avant/après pour chaque suggestion. */
  examples?: FixExample[];
  /** Impact estimé sur le score IA si appliqué. */
  estimatedImpact?: "high" | "medium" | "low";
  /** Lien vers la règle du humanizer applicable. */
  humanizerRuleType?: string;
}

/** Exemple avant/après pour une suggestion. */
export interface FixExample {
  before: string;
  after: string;
}

/** Résultat complet du moteur de fixes suggérés. */
export interface FixEngineResult {
  /** Fixes suggérés, triés par priorité. */
  fixes: SuggestedFix[];
  /** Nombre total de problèmes détectés. */
  totalIssues: number;
  /** Score IA actuel. */
  currentScore: number;
  /** Score IA estimé si tous les fixes sont appliqués. */
  estimatedScoreAfter: number;
}

/* ── Scientific Report (Sprint 11) ──────────────────────────────── */

/** Section d'un rapport scientifique. */
export interface ScientificReportSection {
  /** Titre de la section. */
  title: string;
  /** Contenu HTML de la section. */
  content: string;
}

/** Métadonnées du rapport scientifique. */
export interface ScientificReportMeta {
  /** Titre du rapport. */
  title: string;
  /** Date de génération. */
  generatedAt: string;
  /** Version du moteur d'analyse. */
  version: string;
  /** Nombre de mots analysés. */
  wordCount: number;
  /** Nombre de phrases analysées. */
  sentenceCount: number;
  /** Nombre de caractères. */
  charCount: number;
  /** Langue détectée. */
  language: "fr" | "en" | "mixte";
}

/* ── Humanization Detection (#39-#50) ──────────────────────────── */

/** Classification 4 classes du détecteur d'humanisation. */
export type TextClassification = "human" | "ai" | "ai_humanized" | "ai_paraphrased";

/** Condition de classification. */
export interface ClassificationCondition {
  score: string;
  op: ">" | "<" | ">=" | "<=";
  value: number;
}

/** Règle de classification (évaluée en ordre, première correspondance gagne). */
export interface ClassificationRule {
  name: string;
  /** Toutes les conditions doivent correspondre (AND). */
  conditions: ClassificationCondition[];
  /** Si présent, au moins une doit correspondre (OR). */
  confirmConditions?: ClassificationCondition[];
  classification: TextClassification;
  label: string;
}

/** Configuration d'un sous-score d'humanization (#39-#50). */
export interface HumanizationScoreConfig {
  minItems: number;
  thresholds: Record<string, number>;
  params: Record<string, number>;
}

/** Configuration de la vraisemblance d'humanisation (#50). */
export interface LikelihoodConfig {
  positiveWeights: Record<string, number>;
  negativeWeights: Record<string, number>;
  nuanceWeights: Record<string, number>;
  negativeDampening: number;
}

/** Listes de mots/patterns pour la détection d'humanisation. */
export interface HumanizationLists {
  humanizerConnectors: string[];
  humanizerPhrases: string[];
  paraphraseSignals: string[];
  aiPhrases: string[];
  formalMarkers: string[];
  informalMarkers: string[];
  additionalConnectors: string[];
  structureConnectors: string[];
  approximations: string[];
  temporalMarkers: string[];
}

/** Configuration complète de la détection d'humanisation. */
export interface HumanizationKnowledge {
  minTextLength: number;
  scores: Record<string, HumanizationScoreConfig>;
  likelihood: LikelihoodConfig;
  classificationRules: ClassificationRule[];
  lists: HumanizationLists;
}

/** Seuils de couleur pour les scores (dans l'ordre décroissant). */
export interface ColorThreshold {
  /** Score minimum pour cette couleur. */
  min: number;
  /** Couleur hex. */
  color: string;
}

/** Entrée de phrase IA avec poids de risque. */
export interface WeightedPhrase {
  phrase: string;
  weight: number;
}

/** Entrée de connecteur logique avec poids de risque. */
export interface WeightedConnector {
  connector: string;
  weight: number;
}

/** Configuration globale (composite + SUCKS + pattern engine). */
export interface GlobalConfig {
  /** Points max contribuable par les patterns. */
  maxPatternPoints: number;
  /** Longueur minimale du texte pour analyse (caractères). */
  minAnalysisLength: number;
  /** Nombre max d'exemples par défaut dans les détails. */
  maxExamples: number;
  /** Configuration SUCKS. */
  sucks: Record<string, SucksDimension>;
  /** Configuration du Pattern Engine. */
  patternEngine: PatternEngineConfig;
  /** Seuils de couleur pour les rapports (triés par min décroissant). */
  colorThresholds: ColorThreshold[];
}

/* ── AI Pattern Definitions (migrated from patterns.ts) ────────────── */

/** Définition d'un pattern de détection IA (FR + EN). */
export interface PatternDef {
  category: string;
  severity: "high" | "medium" | "low";
  points: number;
  regex: RegExp;
  issue: string;
  suggestion: string;
}

/* ── Mode Weight Profiles (re-export from modeWeights) ─────────── */

export type { ModeWeightProfile } from "./modeWeights";