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
];

// ── ScientificRegistry ─────────────────────────────────────────────────

class ScientificRegistry {
  private store: Map<string, MetricVersion[]> = new Map();
  private thresholdStore: Map<string, ThresholdVersion[]> = new Map();
  private patternCountHistory: PatternCountVersion[] = [];

  constructor() {
    this.initializeFromLIC();
  }

  /** Initialise le registre avec les 17 modules LIC. */
  private initializeFromLIC(): void {
    const timestamp = new Date().toISOString();
    for (const mod of analysisModules) {
      const entry: MetricVersion = {
        metricId: mod.id,
        version: "2026.07.0",
        timestamp,
        value: knowledge.weight(mod.id),
        source: "calibrated",
        rationale:
          "Valeur initiale issue du LIC (Sprint 5). Calibrée sur le corpus de référence 9 sources.",
      };
      this.register(entry);
    }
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
}

// ── Singleton export ───────────────────────────────────────────────────

export const scientificRegistry = new ScientificRegistry();