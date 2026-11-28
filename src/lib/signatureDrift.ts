// ── Signature Drift Engine ───────────────────────────────────────────────
// Compares two fingerprints and generates natural language explanations
// (in French) describing how a writer's style has evolved.

import { fingerprintDB } from "./fingerprintDB";
import type { StoredFingerprint } from "./fingerprintDB";

// ── Public types ─────────────────────────────────────────────────────────

/** A single drift explanation for one dimension */
export interface DriftExplanation {
  dimension: string;
  label: string;
  direction: "up" | "down";
  magnitude: "low" | "medium" | "high";
  current: number;
  previous: number;
  changePercent: number;
  explanation: string;
  suggestion: string;
}

/** Complete signature drift analysis result */
export interface SignatureDriftResult {
  hasDrift: boolean;
  overallDriftScore: number; // 0-100, higher = more drift
  explanations: DriftExplanation[];
  summary: string;
  timestamp: string;
}

/** Shape accepted by the analysis functions */
export type FingerprintValues = {
  sentenceLength: number;
  vocabularyDensity: number;
  connectorRate: number;
  repetitionRate: number;
  complexity: number;
  personalMarkers: number;
};

// ── Dimension configuration ──────────────────────────────────────────────

interface DimConfig {
  label: string;
  unit: string;
  upExplanation: string;
  downExplanation: string;
  upSuggestion: string;
  downSuggestion: string;
}

const DIM_CONFIG: Record<keyof FingerprintValues, DimConfig> = {
  sentenceLength: {
    label: "Longueur de phrase",
    unit: "mots",
    upExplanation: "Vos phrases sont devenues plus longues ({c} vs {p} {u}).",
    downExplanation: "Vos phrases se sont raccourcies ({c} vs {p} {u}).",
    upSuggestion:
      "Si ce n'est pas intentionnel, essayez de varier la longueur de vos phrases.",
    downSuggestion:
      "Des phrases plus courtes peuvent rendre votre texte plus dynamique.",
  },
  vocabularyDensity: {
    label: "Densité lexicale",
    unit: "TTR",
    upExplanation:
      "Votre vocabulaire s'est diversifié (TTR {c} vs {p}).",
    downExplanation:
      "Votre vocabulaire s'est appauvri (TTR {c} vs {p}).",
    upSuggestion: "Excellent signe de maturation stylistique.",
    downSuggestion:
      "Essayez d'introduire des synonymes et de varier votre lexique.",
  },
  connectorRate: {
    label: "Taux de connecteurs",
    unit: "",
    upExplanation:
      "Vous utilisez davantage de connecteurs logiques ({c} vs {p}).",
    downExplanation:
      "Vous utilisez moins de connecteurs logiques ({c} vs {p}).",
    upSuggestion:
      "Attention à ne pas trop structurer votre texte — cela peut paraître artificiel.",
    downSuggestion:
      "Un minimum de connecteurs aide à la fluidité du texte.",
  },
  repetitionRate: {
    label: "Taux de répétition",
    unit: "",
    upExplanation:
      "Vos répétitions lexicales ont augmenté ({c} vs {p}).",
    downExplanation:
      "Vos répétitions lexicales ont diminué ({c} vs {p}).",
    upSuggestion:
      "Relisez votre texte pour identifier les mots répétés et chercher des alternatives.",
    downSuggestion:
      "Bonne tendance — continuez à diversifier votre vocabulaire.",
  },
  complexity: {
    label: "Complexité lexicale",
    unit: "caractères",
    upExplanation:
      "Vos mots sont plus longs en moyenne ({c} vs {p} {u}).",
    downExplanation:
      "Vos mots se sont simplifiés ({c} vs {p} {u}).",
    upSuggestion:
      "Attention à la lisibilité — des mots trop complexes peuvent perdre le lecteur.",
    downSuggestion:
      "Un vocabulaire plus simple peut améliorer l'accessibilité.",
  },
  personalMarkers: {
    label: "Marqueurs personnels",
    unit: "",
    upExplanation:
      "Vous utilisez davantage la première personne ({c} vs {p}).",
    downExplanation:
      "Vous utilisez moins la première personne ({c} vs {p}).",
    upSuggestion:
      "Une présence accrue de « je » renforce votre voix d'auteur.",
    downSuggestion:
      "Si l'intention est d'être plus objectif, c'est une bonne évolution.",
  },
};

// ── Helpers ──────────────────────────────────────────────────────────────

const DIMENSION_KEYS = Object.keys(DIM_CONFIG) as (keyof FingerprintValues)[];

/** Minimum percent change to be considered a drift (< 5 % is noise) */
const DRIFT_THRESHOLD = 5;

function classifyMagnitude(absPercent: number): "low" | "medium" | "high" {
  if (absPercent < 10) return "low";
  if (absPercent <= 25) return "medium";
  return "high";
}

function fmt(value: number, dim: keyof FingerprintValues): string {
  if (dim === "vocabularyDensity") return value.toFixed(2);
  if (
    dim === "connectorRate" ||
    dim === "repetitionRate" ||
    dim === "personalMarkers"
  )
    return value.toFixed(3);
  return value.toFixed(1);
}

function fillTemplate(
  tpl: string,
  current: string,
  previous: string,
  unit: string,
): string {
  return tpl.replace("{c}", current).replace("{p}", previous).replace("{u}", unit);
}

// ── Core analysis ────────────────────────────────────────────────────────

/**
 * Analyze signature drift between two fingerprint snapshots.
 * Generates French natural language explanations per dimension.
 */
export function analyzeSignatureDrift(
  current: FingerprintValues,
  reference: FingerprintValues,
): SignatureDriftResult {
  const explanations: DriftExplanation[] = [];

  for (const dim of DIMENSION_KEYS) {
    const cur = current[dim];
    const prev = reference[dim];

    // Avoid division by zero
    const changePercent =
      prev === 0 ? (cur === 0 ? 0 : 100) : ((cur - prev) / Math.abs(prev)) * 100;

    const absPercent = Math.abs(changePercent);

    // Filter out stable dimensions
    if (absPercent < DRIFT_THRESHOLD) continue;

    const direction: "up" | "down" = changePercent >= 0 ? "up" : "down";
    const magnitude = classifyMagnitude(absPercent);
    const cfg = DIM_CONFIG[dim];

    const template =
      direction === "up" ? cfg.upExplanation : cfg.downExplanation;
    const suggestion =
      direction === "up" ? cfg.upSuggestion : cfg.downSuggestion;

    const explanation = fillTemplate(
      template,
      fmt(cur, dim),
      fmt(prev, dim),
      cfg.unit,
    );

    explanations.push({
      dimension: dim,
      label: cfg.label,
      direction,
      magnitude,
      current: cur,
      previous: prev,
      changePercent: Math.round(absPercent * 10) / 10,
      explanation,
      suggestion,
    });
  }

  // Sort: high magnitude first, then medium, then low
  const magOrder = { high: 0, medium: 1, low: 2 };
  explanations.sort((a, b) => magOrder[a.magnitude] - magOrder[b.magnitude]);

  // Compute overall drift score (0–100)
  const overallDriftScore =
    explanations.length === 0
      ? 0
      : Math.min(
          100,
          Math.round(
            explanations.reduce((sum, e) => sum + e.changePercent, 0) /
              explanations.length,
          ),
        );

  const summary = buildSummary(explanations);

  return {
    hasDrift: explanations.length > 0,
    overallDriftScore,
    explanations,
    summary,
    timestamp: new Date().toISOString(),
  };
}

// ── Summary builder ──────────────────────────────────────────────────────

function buildSummary(explanations: DriftExplanation[]): string {
  if (explanations.length === 0) {
    return "Votre style reste stable — aucune dérive significative détectée.";
  }

  const count = explanations.length;

  // Pick the top 2 most significant changes for the summary
  const top = explanations.slice(0, 2);
  const parts = top.map((e) => e.explanation.replace(/\.$/, ""));
  const clauses = parts.join(" et ");

  if (count <= 2) {
    return `Votre style a évolué sur ${count} dimension${count > 1 ? "s" : ""}. ${clauses}.`;
  }

  return `Votre style a évolué sur ${count} dimensions. ${clauses}.`;
}

// ── Convenience: compare against latest stored fingerprint ────────────────

/**
 * Analyze drift of a current fingerprint against the most recent
 * stored fingerprint in the database.
 * Returns `null` when no reference fingerprint exists.
 */
export async function analyzeDriftAgainstLatest(
  current: FingerprintValues,
): Promise<SignatureDriftResult | null> {
  const latest: StoredFingerprint | undefined =
    await fingerprintDB.getLatest();

  if (!latest) return null;

  return analyzeSignatureDrift(current, latest.fingerprint);
}