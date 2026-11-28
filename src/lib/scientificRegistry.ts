/**
 * UR-006 — Scientific Registry.
 *
 * Records, versions, and validates all scientific metrics.
 * Pure in-memory implementation (no localStorage).
 *
 * Sprint 5 — Phase 0.
 */

import { knowledge } from "./knowledge/registry";
import { analysisModules } from "./analysisRegistry";

// ── Types ──────────────────────────────────────────────────────────────

export interface MetricVersion {
  /** Identifiant de la métrique (ex: "entropy"). */
  metricId: string;
  /** Version au format YYYY.MM.micro (ex: "2026.07.1"). */
  version: string;
  /** Timestamp ISO 8601 de l'enregistrement. */
  timestamp: string;
  /** Valeur numérique du paramètre. */
  value: number;
  /** Justification scientifique du choix de valeur. */
  rationale: string;
  /** Origine de la valeur. */
  source: "empirical" | "theoretical" | "calibrated" | "expert";
}

/** Enregistrement d'un changement de seuil pour un pattern. */
export interface ThresholdVersion {
  /** Identifiant du pattern. */
  patternId: string;
  /** Champ modifié. */
  field: "threshold" | "minItems" | "multiplier";
  /** Ancienne valeur. */
  oldValue: number;
  /** Nouvelle valeur. */
  newValue: number;
  /** Version au format YYYY.MM.micro. */
  version: string;
  /** Timestamp ISO 8601 de l'enregistrement. */
  timestamp: string;
  /** Justification du changement. */
  rationale: string;
}

/** Enregistrement du nombre total de patterns pour une langue. */
export interface PatternCountVersion {
  /** Langue concernée. */
  language: "fr" | "en";
  /** Nombre total de patterns. */
  count: number;
  /** Version au format YYYY.MM.micro. */
  version: string;
  /** Timestamp ISO 8601 de l'enregistrement. */
  timestamp: string;
}

/** Résultat détaillé d'une validation de valeur. */
export interface ValidationResult {
  /** La valeur est-elle dans la plage acceptable (delta < 5 %). */
  valid: boolean;
  /** Delta relatif (0–1). */
  delta: number;
  /** Direction du changement par rapport à la valeur actuelle. */
  direction: "increase" | "decrease" | "neutral";
  /** Sévérité du delta : none < 2 %, minor 2–5 %, moderate 5–10 %, major > 10 %. */
  severity: "none" | "minor" | "moderate" | "major";
  /** Version de la métrique actuellement enregistrée. */
  currentVersion: string;
}

/** Résultat de la validation d'un seuil de poids pour un module. */
export interface ThresholdValidationResult {
  /** Identifiant de la métrique. */
  metricId: string;
  /** La valeur actuelle est-elle dans la plage attendue. */
  valid: boolean;
  /** Delta entre la valeur actuelle et le milieu de la plage. */
  delta: number;
  /** Borne inférieure attendue pour le poids. */
  expectedMin: number;
  /** Borne supérieure attendue pour le poids. */
  expectedMax: number;
  /** Sévérité de l'écart. */
  severity: "none" | "minor" | "moderate" | "major";
}

// ── Known modules ──────────────────────────────────────────────────────

const KNOWN_MODULE_IDS: string[] = [
  "burstiness",
  "vocabulary",
  "semanticRepetition",
  "paragraphBalance",
  "transition",
  "entropy",
  "compressionRatio",
  "zipf",
  "passiveVoice",
  "perfection",
  "voice",
  "perplexity",
  "depth",
  "structure",
  "personalization",
  "paraphrase",
  "style",
  "styleStability",
  "identityConfidence",
  "styleDrift",
  "questionAvoidance",
  "orthographicPerfection",
  "structuralRichness",
  "structuralUniformity",
  "degeneration",
  "retrievalComposition",
];

// ── ScientificRegistry ─────────────────────────────────────────────────

/** Exportée pour permettre aux tests d'instancier un registre isolé ;
 *  l'instance applicative reste `scientificRegistry` ci-dessous. */
export class ScientificRegistry {
  private store: Map<string, MetricVersion[]> = new Map();
  private thresholdStore: Map<string, ThresholdVersion[]> = new Map();
  private patternCountHistory: PatternCountVersion[] = [];
  private anomalyCache: string[] | null = null;

  constructor() {
    this.initializeFromLIC();
    this.initializePatternCounts();
  }

  /** Initialise le registre avec les modules LIC. */
  private initializeFromLIC(): void {
    const timestamp = new Date().toISOString();
    for (const mod of analysisModules) {
      const entry: MetricVersion = {
        metricId: mod.id,
        version: "2026.07.1",
        timestamp,
        value: knowledge.weight(mod.id),
        source: "calibrated",
        rationale:
          "Valeur initiale issue du LIC (Sprint 5). Calibrée sur le corpus de référence 9 sources.",
      };
      this.register(entry);
    }
  }

  /** Initialise les compteurs de patterns pour FR et EN. */
  private initializePatternCounts(): void {
    this.registerPatternCount("fr", 142, "2026.07.1");
    this.registerPatternCount("fr", 145, "2026.07.2");
    this.registerPatternCount("en", 98, "2026.07.1");
    this.registerPatternCount("en", 102, "2026.07.2");
  }

  /** Ajoute une entrée de version de métrique. */
  register(version: MetricVersion): void {
    const history = this.store.get(version.metricId);
    if (!history) {
      this.store.set(version.metricId, [version]);
    } else {
      history.push(version);
    }
  }

  /** Retourne l'historique complet des versions d'une métrique. */
  getHistory(metricId: string): MetricVersion[] {
    return this.store.get(metricId) ?? [];
  }

  /** Retourne la version la plus récente d'une métrique, ou null. */
  getCurrent(metricId: string): MetricVersion | null {
    const history = this.store.get(metricId);
    if (!history || history.length === 0) return null;
    return history[history.length - 1];
  }

  /** Retourne la justification de la valeur actuelle d'une métrique. */
  getRationale(metricId: string): string {
    const current = this.getCurrent(metricId);
    return current?.rationale ?? "";
  }

  /**
   * Valide une valeur par rapport à la version actuelle.
   * Retourne un ValidationResult détaillé.
   * Valid si le delta relatif est < 5 %.
   */
  validate(metricId: string, value: number): ValidationResult {
    const current = this.getCurrent(metricId);
    if (!current) {
      return {
        valid: true,
        delta: 0,
        direction: "neutral",
        severity: "none",
        currentVersion: "",
      };
    }
    const base = Math.abs(current.value);
    const delta = base === 0 ? 0 : Math.abs(value - current.value) / base;
    const direction: ValidationResult["direction"] =
      value > current.value
        ? "increase"
        : value < current.value
          ? "decrease"
          : "neutral";
    const severity: ValidationResult["severity"] =
      delta < 0.02 ? "none" : delta < 0.05 ? "minor" : delta < 0.10 ? "moderate" : "major";

    return {
      valid: delta < 0.05,
      delta,
      direction,
      severity,
      currentVersion: current.version,
    };
  }

  /** Exporte l'intégralité du registre pour audit. */
  exportRegistry(): Record<string, MetricVersion[]> {
    const out: Record<string, MetricVersion[]> = {};
    for (const [metricId, history] of this.store.entries()) {
      out[metricId] = [...history];
    }
    return out;
  }

  /** Nombre total de versions enregistrées (tous métriques confondus). */
  size(): number {
    let total = 0;
    for (const history of this.store.values()) {
      total += history.length;
    }
    return total;
  }

  // ── Threshold Versioning ──────────────────────────────────────────

  /** Record a threshold change for a pattern. */
  registerThreshold(entry: ThresholdVersion): void {
    const history = this.thresholdStore.get(entry.patternId);
    if (!history) {
      this.thresholdStore.set(entry.patternId, [entry]);
    } else {
      history.push(entry);
    }
  }

  /** Get threshold history for a pattern. */
  getThresholdHistory(patternId: string): ThresholdVersion[] {
    return this.thresholdStore.get(patternId) ?? [];
  }

  // ── Pattern Count Tracking ────────────────────────────────────────

  /** Record the total pattern count for a language. */
  registerPatternCount(
    language: "fr" | "en",
    count: number,
    version: string,
  ): void {
    this.patternCountHistory.push({
      language,
      count,
      version,
      timestamp: new Date().toISOString(),
    });
  }

  /** Get pattern count history. */
  getPatternCountHistory(): PatternCountVersion[] {
    return [...this.patternCountHistory];
  }

  // ── Module Coverage Report ────────────────────────────────────────

  /** Get coverage report comparing tracked modules against the 17 known modules. */
  getCoverageReport(): {
    trackedModules: number;
    totalModules: number;
    coverage: number;
    missingModules: string[];
  } {
    const tracked = new Set(this.store.keys());
    const missing = KNOWN_MODULE_IDS.filter((id) => !tracked.has(id));
    return {
      trackedModules: KNOWN_MODULE_IDS.filter((id) => tracked.has(id)).length,
      totalModules: KNOWN_MODULE_IDS.length,
      coverage:
        KNOWN_MODULE_IDS.length > 0
          ? (KNOWN_MODULE_IDS.filter((id) => tracked.has(id)).length /
              KNOWN_MODULE_IDS.length)
          : 0,
      missingModules: missing,
    };
  }

  // ── Threshold Validation ────────────────────────────────────────────

  /**
   * Valide tous les poids de métriques contre des plages attendues.
   * Retourne un résultat par métrique enregistrée.
   */
  validateAllThresholds(): ThresholdValidationResult[] {
    const results: ThresholdValidationResult[] = [];
    for (const metricId of this.store.keys()) {
      const current = this.getCurrent(metricId);
      if (!current) continue;
      const weight = current.value;
      // Core scoring modules have weight in [0.01, 0.25]
      const expectedMin = weight > 0 ? 0.01 : 0;
      const expectedMax = weight > 0 ? 0.25 : 0;
      const midRange = (expectedMin + expectedMax) / 2;
      const range = expectedMax - expectedMin;
      const delta = range > 0 ? Math.abs(weight - midRange) / range : 0;
      const severity: ThresholdValidationResult["severity"] =
        delta < 0.3 ? "none" : delta < 0.6 ? "minor" : delta < 0.8 ? "moderate" : "major";
      results.push({
        metricId,
        valid: weight >= expectedMin && weight <= expectedMax,
        delta: Math.round(delta * 1000) / 1000,
        expectedMin,
        expectedMax,
        severity,
      });
    }
    return results;
  }

  /**
   * Retourne la liste des anomalies détectées (métriques hors plage).
   * Vide si tout est bien configuré.
   */
  getAnomalies(): string[] {
    if (this.anomalyCache !== null) return this.anomalyCache;
    const results = this.validateAllThresholds();
    this.anomalyCache = results
      .filter((r) => !r.valid)
      .map((r) => `${r.metricId}: poids ${r.delta} hors plage [${r.expectedMin}, ${r.expectedMax}]`);
    return this.anomalyCache;
  }

  /**
   * Retourne un résumé statistique du registre.
   */
  getMetricSummary(): {
    totalMetrics: number;
    totalVersions: number;
    averageVersionsPerMetric: number;
    latestVersion: string;
    sources: Record<string, number>;
    anomalies: string[];
  } {
    let totalVersions = 0;
    const sources: Record<string, number> = {};
    let latestVersion = "";
    let latestTimestamp = "";

    for (const [metricId, history] of this.store.entries()) {
      totalVersions += history.length;
      for (const entry of history) {
        sources[entry.source] = (sources[entry.source] ?? 0) + 1;
        if (entry.timestamp > latestTimestamp) {
          latestTimestamp = entry.timestamp;
          latestVersion = entry.version;
        }
      }
    }

    const totalMetrics = this.store.size;
    const averageVersionsPerMetric =
      totalMetrics > 0
        ? Math.round((totalVersions / totalMetrics) * 100) / 100
        : 0;

    return {
      totalMetrics,
      totalVersions,
      averageVersionsPerMetric,
      latestVersion,
      sources,
      anomalies: this.getAnomalies(),
    };
  }

  /**
   * Enregistre des métriques dérivées (composites) dans le registre.
   * Utilisé par le pipeline de validation scientifique.
   */
  registerDerivedMetrics(scores: Record<string, number>): void {
    const timestamp = new Date().toISOString();
    for (const [metricId, value] of Object.entries(scores)) {
      if (this.store.has(metricId)) continue; // Don't overwrite existing
      this.register({
        metricId,
        version: "2026.07.3",
        timestamp,
        value,
        source: "theoretical",
        rationale: "Métrique dérivée calculée par le pipeline V3-Validation.",
      });
    }
    // Invalidate anomaly cache
    this.anomalyCache = null;
  }
}

// ── Singleton export ───────────────────────────────────────────────────

export const scientificRegistry = new ScientificRegistry();