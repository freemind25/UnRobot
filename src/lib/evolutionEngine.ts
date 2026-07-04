// ── UnRobot Evolution Engine ──────────────────────────────────────────
// Tracks how a user's writing style evolves over time using stored fingerprints.

import type { StoredFingerprint } from "./fingerprintDB";

export type TrendDirection = "up" | "down" | "stable";

export interface DimensionTrend {
  dimension: string;
  label: string;
  values: Array<{ date: string; value: number }>;
  trend: TrendDirection;
  change: number;
  firstValue: number;
  lastValue: number;
}

export interface EvolutionResult {
  fingerprints: StoredFingerprint[];
  dimensionTrends: DimensionTrend[];
  overallChange: number;
  period: { start: string; end: string };
  hasEnoughData: boolean;
}

const DIM_LABELS: Record<string, string> = {
  sentenceLength: "Longueur de phrase",
  vocabularyDensity: "Densité lexicale",
  connectorRate: "Taux de connecteurs",
  repetitionRate: "Taux de répétition",
  complexity: "Complexité",
  personalMarkers: "Marqueurs personnels",
};

const DIMENSIONS = Object.keys(DIM_LABELS) as (keyof StoredFingerprint["fingerprint"])[];

function pctChange(first: number, last: number): number {
  if (first === 0 && last === 0) return 0;
  if (first === 0) return last > 0 ? 100 : -100;
  return Math.round(((last - first) / Math.abs(first)) * 1000) / 10;
}

function classifyTrend(change: number): TrendDirection {
  if (change > 5) return "up";
  if (change < -5) return "down";
  return "stable";
}

export async function computeEvolution(tag?: string): Promise<EvolutionResult> {
  const { fingerprintDB } = await import("./fingerprintDB");

  const all = tag ? await fingerprintDB.getByTag(tag) : await fingerprintDB.getAll();
  const fps = [...all].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );

  if (fps.length < 2) {
    return {
      fingerprints: fps,
      dimensionTrends: [],
      overallChange: 0,
      period: { start: "", end: "" },
      hasEnoughData: false,
    };
  }

  const dimensionTrends: DimensionTrend[] = DIMENSIONS.map((dim) => {
    const values = fps.map((fp) => ({
      date: fp.createdAt,
      value: fp.fingerprint[dim],
    }));
    const firstValue = values[0].value;
    const lastValue = values[values.length - 1].value;
    const change = pctChange(firstValue, lastValue);
    return {
      dimension: dim,
      label: DIM_LABELS[dim],
      values,
      trend: classifyTrend(change),
      change,
      firstValue,
      lastValue,
    };
  });

  const overallChange =
    Math.round(
      (dimensionTrends.reduce((sum, dt) => sum + Math.abs(dt.change), 0) /
        dimensionTrends.length) *
        10,
    ) / 10;

  return {
    fingerprints: fps,
    dimensionTrends,
    overallChange,
    period: {
      start: fps[0].createdAt,
      end: fps[fps.length - 1].createdAt,
    },
    hasEnoughData: true,
  };
}