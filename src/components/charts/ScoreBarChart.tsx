"use client";

import React, { useMemo, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  CartesianGrid,
} from "recharts";
import type { AIAnalysisResult } from "@/lib/textAnalysis";

/* ── Types ── */

interface ScoreBarChartProps {
  analysis: AIAnalysisResult;
  /** Which metrics to display */
  variant?: "all" | "top" | "style";
  className?: string;
}

/* ── Helpers ── */

function scoreColor(value: number): string {
  if (value >= 70) return "#ef4444";
  if (value >= 45) return "#f59e0b";
  return "#22c55e";
}

interface MetricEntry {
  name: string;
  shortName: string;
  value: number;
  category: string;
}

const ALL_METRICS: (keyof AIAnalysisResult)[] = [
  "burstinessScore",
  "transitionScore",
  "perfectionScore",
  "voiceScore",
  "perplexityScore",
  "vocabularyScore",
  "depthScore",
  "structureScore",
  "semanticRepetitionScore",
  "personalizationScore",
  "paraphraseScore",
  "styleScore",
  "paragraphBalanceScore",
  "entropyScore",
  "compressionRatioScore",
  "zipfScore",
  "passiveVoiceScore",
];

const METRIC_LABELS: Record<string, { name: string; short: string; cat: string }> = {
  burstinessScore: { name: "Burstiness (rythme)", short: "Burst.", cat: "rythme" },
  transitionScore: { name: "Transitions (connecteurs)", short: "Trans.", cat: "style" },
  perfectionScore: { name: "Perfection (lisse)", short: "Perf.", cat: "style" },
  voiceScore: { name: "Voix générique", short: "Voix", cat: "style" },
  perplexityScore: { name: "Perplexité", short: "Perpl.", cat: "statistique" },
  vocabularyScore: { name: "Vocabulaire (TTR)", short: "Voc.", cat: "lexique" },
  depthScore: { name: "Profondeur (concret)", short: "Prof.", cat: "contenu" },
  structureScore: { name: "Structure IA", short: "Struct.", cat: "structure" },
  semanticRepetitionScore: { name: "Répétition sémantique", short: "Rép.S.", cat: "lexique" },
  personalizationScore: { name: "Personnalisation", short: "Perso.", cat: "style" },
  paraphraseScore: { name: "Paraphrase IA", short: "Para.", cat: "style" },
  styleScore: { name: "Style LLM", short: "Style", cat: "style" },
  paragraphBalanceScore: { name: "Équilibre paragraphes", short: "Éq. §", cat: "structure" },
  entropyScore: { name: "Entropie lexicale", short: "Entro.", cat: "statistique" },
  compressionRatioScore: { name: "Ratio compression", short: "Compr.", cat: "statistique" },
  zipfScore: { name: "Loi de Zipf", short: "Zipf", cat: "statistique" },
  passiveVoiceScore: { name: "Voix passive", short: "Pass.", cat: "style" },
};

/* ── Category filter colors ── */

const CATEGORY_COLORS: Record<string, string> = {
  rythme: "#6B4FBB",
  style: "#C17F4A",
  lexique: "#3b82f6",
  structure: "#8b5cf6",
  contenu: "#14b8a6",
  statistique: "#6366f1",
};

/* ── Custom Tooltip ── */

interface BarTooltipPayload {
  name: string;
  value: number;
  payload: MetricEntry;
}

const BarTooltip: React.FC<{ active?: boolean; payload?: BarTooltipPayload[] }> = ({
  active,
  payload,
}) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-lg border px-3 py-2 text-xs shadow-lg bg-popover text-popover-foreground">
      <div className="font-medium">{d.name}</div>
      <div className="flex items-center gap-2 mt-0.5">
        <span className="text-base font-bold font-machine" style={{ color: scoreColor(d.value) }}>
          {d.value}%
        </span>
        <span
          className="px-1.5 py-0.5 rounded text-[10px] font-semibold"
          style={{
            background: CATEGORY_COLORS[d.category] + "22",
            color: CATEGORY_COLORS[d.category],
          }}
        >
          {d.category}
        </span>
      </div>
    </div>
  );
};

/* ── Component ── */

export const ScoreBarChart: React.FC<ScoreBarChartProps> = ({
  analysis,
  variant = "all",
  className,
}) => {
  const [sortBy, setSortBy] = useState<"default" | "asc" | "desc">("default");

  const data = useMemo<MetricEntry[]>(() => {
    let metrics = ALL_METRICS.map((key) => {
      const label = METRIC_LABELS[key] || { name: key, short: key, cat: "autre" };
      return {
        name: label.name,
        shortName: label.short,
        value: (analysis[key] as number) ?? 0,
        category: label.cat,
      };
    });

    if (variant === "top") {
      metrics = metrics.filter((m) => m.value >= 50);
    }
    if (variant === "style") {
      metrics = metrics.filter((m) => m.category === "style");
    }

    if (sortBy === "desc") metrics.sort((a, b) => b.value - a.value);
    else if (sortBy === "asc") metrics.sort((a, b) => a.value - b.value);

    return metrics;
  }, [analysis, variant, sortBy]);

  const topMetric = useMemo(
    () => [...data].sort((a, b) => b.value - a.value)[0],
    [data],
  );
  const avgScore = useMemo(
    () => Math.round(data.reduce((s, d) => s + d.value, 0) / data.length),
    [data],
  );

  return (
    <div className={className}>
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          Distribution des scores
        </h4>
        <div className="flex items-center gap-1">
          {(["default", "desc", "asc"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setSortBy(s)}
              className={`px-2 py-0.5 rounded text-[10px] font-machine transition-colors ${
                sortBy === s
                  ? "bg-signal/15 text-signal"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {s === "default" ? "Module" : s === "desc" ? "↓ Desc" : "↑ Asc"}
            </button>
          ))}
        </div>
      </div>

      {/* Summary chips */}
      <div className="flex items-center gap-2 mb-3">
        <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-machine">
          moy. {avgScore}%
        </span>
        {topMetric && (
          <span
            className="text-[10px] px-2 py-0.5 rounded-full font-machine"
            style={{
              background: scoreColor(topMetric.value) + "18",
              color: scoreColor(topMetric.value),
            }}
          >
            pic : {topMetric.shortName} ({topMetric.value}%)
          </span>
        )}
      </div>

      <ResponsiveContainer width="100%" height={data.length * 28 + 20}>
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 0, right: 50, left: 8, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            horizontal={false}
            stroke="hsl(var(--border))"
          />
          <XAxis
            type="number"
            domain={[0, 100]}
            tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="shortName"
            tick={{
              fontSize: 10,
              fill: "hsl(var(--muted-foreground))",
              fontFamily: "'DM Mono', monospace",
            }}
            axisLine={false}
            tickLine={false}
            width={55}
          />
          <Tooltip content={<BarTooltip />} cursor={{ fill: "hsl(var(--accent))" }} />
          <Bar
            dataKey="value"
            radius={[0, 4, 4, 0]}
            animationDuration={600}
            animationEasing="ease-out"
          >
            {data.map((entry, index) => (
              <Cell key={index} fill={scoreColor(entry.value)} opacity={0.85} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export default ScoreBarChart;