/**
 * Linguistic Intelligence Core (LIC) — Registre public.
 *
 * Point d'entrée unique pour toute la connaissance linguistique.
 * Aucune valeur métier (seuil, poids, recommandation) ne doit être
 * codée en dur dans les algorithmes — tout passe par ici.
 *
 * Usage :
 *   import { knowledge } from "./knowledge/registry";
 *   const config = knowledge.metric("entropy");   // MetricConfig
 *   const weight = knowledge.weight("burstiness"); // number
 *   const rules  = knowledge.details("voice");    // DetailRule[]
 *
 * Sprint 5 — Phase 0.
 */

import { METRIC_CONFIGS } from "./metrics";
import { DETAIL_RULES, CHECKLIST_RULES, GLOBAL_CONFIG, FORENSICS_CONFIG } from "./evidence";
import { HUMANIZATION_KNOWLEDGE } from "./humanization";
import { AI_PHRASES, WEIGHTED_CONNECTORS } from "./phrases";
import { FR_PATTERNS } from "./patterns-fr";
import { EN_PATTERNS } from "./patterns-en";
import { AR_PATTERNS } from "./patterns-ar";
import { MODE_WEIGHT_PROFILES } from "./modeWeights";
import type { ModeWeightProfile } from "./modeWeights";
import type { MetricConfig, DetailRule, ChecklistRule, ResolvedChecklistRule, GlobalConfig, HumanizationKnowledge, HumanizationScoreConfig, ForensicsConfig, WeightedPhrase, WeightedConnector, PatternDef } from "./types";

/**
 * Résout une règle de checklist : la variante `pattern` garantit `patternFlag`,
 * la variante `score` garantit `scoreMetric`/`comparison`/`value`.
 *
 * Une règle incomplète (éditeur de règles, pack importé) reste acceptée : les
 * champs absents prennent une valeur neutre plutôt que de propager un
 * `undefined` dans les comparaisons de l'analyse.
 */
export function resolveChecklistRule(rule: ChecklistRule): ResolvedChecklistRule {
  if (rule.type === "pattern") {
    return { label: rule.label, type: "pattern", patternFlag: rule.patternFlag ?? "" };
  }
  return {
    label: rule.label,
    type: "score",
    scoreMetric: rule.scoreMetric ?? "",
    comparison: rule.comparison === ">" ? ">" : "<",
    value: rule.value ?? 0,
  };
}

/**
 * API publique du Linguistic Intelligence Core.
 *
 * Design : objet singleton avec méthodes typées.
 * Pas de classe, pas de dépendance circulaire, pure lecture.
 */
export const knowledge = {
  // ── Métriques ──────────────────────────────────────────────────────

  /** Retourne la configuration complète d'une métrique. */
  metric(id: string): MetricConfig {
    const cfg = METRIC_CONFIGS[id];
    if (!cfg) throw new Error(`[LIC] Métrique inconnue : "${id}"`);
    return cfg;
  },

  /** Retourne le poids d'une métrique dans le score composite. */
  weight(id: string, mode?: string): number {
    const cfg = this.metric(id);
    if (mode && cfg.modeWeights && mode in cfg.modeWeights) {
      return cfg.modeWeights[mode];
    }
    return cfg.weight;
  },

  /** Retourne un seuil nommé d'une métrique. */
  threshold(metricId: string, key: string): number {
    const thresholds = this.metric(metricId).thresholds;
    if (!thresholds || !(key in thresholds)) {
      throw new Error(`[LIC] Seuil inconnu : "${metricId}.${key}"`);
    }
    return thresholds[key];
  },

  /** Retourne un paramètre nommé d'une métrique. */
  param(metricId: string, key: string): number {
    const params = this.metric(metricId).params;
    if (!params || !(key in params)) {
      throw new Error(`[LIC] Paramètre inconnu : "${metricId}.${key}"`);
    }
    return params[key];
  },

  /** Retourne le multiplicateur d'une métrique (0 si non défini). */
  multiplier(id: string): number {
    return this.metric(id).multiplier ?? 0;
  },

  /** Nombre minimum de mots d'une métrique (0 si non défini). */
  minWords(id: string): number {
    return this.metric(id).minWords ?? 0;
  },

  /** Nombre minimum de mots uniques d'une métrique (0 si non défini). */
  minUniqueWords(id: string): number {
    return this.metric(id).minUniqueWords ?? 0;
  },

  /** Toutes les configs métriques. */
  allMetrics(): Record<string, MetricConfig> {
    return METRIC_CONFIGS;
  },

  /** Poids composites (pour le score IA multi-signaux). */
  compositeWeights(): Record<string, number> {
    const weights: Record<string, number> = {};
    for (const [id, cfg] of Object.entries(METRIC_CONFIGS)) {
      if (cfg.weight > 0) weights[id] = cfg.weight;
    }
    return weights;
  },

  // ── Preuves et détails ─────────────────────────────────────────────

  /** Règles de détails pour une métrique donnée. */
  details(metricId: string): DetailRule[] {
    return DETAIL_RULES.filter((r) => r.metricId === metricId);
  },

  /** Toutes les règles de détails. */
  allDetails(): DetailRule[] {
    return DETAIL_RULES;
  },

  // ── Checklist ──────────────────────────────────────────────────────

  /** Toutes les règles de checklist. */
  checklist(): ChecklistRule[] {
    return CHECKLIST_RULES;
  },

  /**
   * Règles de checklist résolues : les champs optionnels de chaque variante sont
   * renseignés une seule fois par `resolveChecklistRule`, pour que les appelants
   * n'aient ni `as` ni valeur par défaut à connaître.
   */
  resolvedChecklist(): ResolvedChecklistRule[] {
    return CHECKLIST_RULES.map(resolveChecklistRule);
  },

  // ── Configuration globale ──────────────────────────────────────────

  /** Configuration globale (SUCKS, Pattern Engine, etc.). */
  global(): GlobalConfig {
    return GLOBAL_CONFIG;
  },

  // ── Humanization Detection ───────────────────────────────────────────

  /** Configuration complète de la détection d'humanisation. */
  humanization(): HumanizationKnowledge {
    return HUMANIZATION_KNOWLEDGE;
  },

  /** Config d'un sous-score d'humanization (#39-#50). */
  humanScore(id: string): HumanizationScoreConfig {
    const cfg = HUMANIZATION_KNOWLEDGE.scores[id];
    if (!cfg) throw new Error(`[LIC] Sous-score humanization inconnu : "${id}"`);
    return cfg;
  },

  // ── Forensics (Sprint 9) ─────────────────────────────────────────────

  /** Configuration complète du moteur forensique. */
  forensics(): ForensicsConfig {
    return FORENSICS_CONFIG;
  },

  // ── Phrases IA & Connecteurs (Sprint 12) ─────────────────────────────

  /** Phrases génériques typiques de l'IA avec poids de risque. */
  aiPhrases(): readonly WeightedPhrase[] {
    return AI_PHRASES;
  },

  /** Connecteurs logiques avec poids de risque IA. */
  connectors(): readonly WeightedConnector[] {
    return WEIGHTED_CONNECTORS;
  },

  // ── AI Patterns (migrated from patterns.ts) ─────────────────────────

  /** Tous les patterns de détection IA (FR + EN + AR + structurels). */
  patterns(): PatternDef[] {
    return [...FR_PATTERNS, ...EN_PATTERNS, ...AR_PATTERNS];
  },

  // ── Mode Weight Profiles (Sprint 6) ──────────────────────────────

  /** Tous les profils de poids par mode d'humanisation. */
  allModeProfiles(): Record<string, ModeWeightProfile> {
    return { ...MODE_WEIGHT_PROFILES };
  },
} as const;