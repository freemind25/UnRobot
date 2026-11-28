"use client";

import React, { useMemo } from "react";
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import type { AIAnalysisResult } from "@/lib/textAnalysis";

/* ── Types ── */

interface AnalysisRadarChartProps {
  analysis: AIAnalysisResult;
  /** Show humanization sub-scores instead of main metrics */
  variant?: "main" | "humanization";
  className?: string;
}

/* ── Color mapping ── */

const CHART_COLORS = {
  fill: "rgba(107, 79, 187, 0.18)",
  stroke: "#6B4FBB",
  dot: "#6B4FBB",
  grid: "hsl(var(--border))",
  label: "hsl(var(--muted-foreground))",
  threshold: "#ef4444",
  tooltipBg: "hsl(var(--popover))",
  tooltipBorder: "hsl(var(--border))",
  tooltipText: "hsl(var(--popover-foreground))",
};

/* ── Custom Tooltip ── */

interface TooltipPayloadEntry {
  name: string;
  value: number;
  payload: { metric: string; value: number };
  color: string;
}

const CustomTooltip: React.FC<{ active?: boolean; payload?: TooltipPayloadEntry[] }> = ({
  active,
  payload,
}) => {
  if (!active || !payload?.length) return null;
  const d = payload[0];
  const severity =
    d.value >= 70
      ? { label: "Suspect", color: "#ef4444" }
      : d.value >= 45
        ? { label: "Ambigu", color: "#f59e0b" }
        : { label: "Naturel", color: "#22c55e" };

  return (
    <div
      className="rounded-lg border px-3 py-2 text-xs shadow-lg"
      style={{
        background: CHART_COLORS.tooltipBg,
        borderColor: CHART_COLORS.tooltipBorder,
        color: CHART_COLORS.tooltipText,
      }}
    >
      <div className="font-medium">{d.payload.metric}</div>
      <div className="flex items-center gap-2 mt-0.5">
        <span className="text-base font-bold font-machine" style={{ color: d.color }}>
          {d.value}%
        </span>
        <span
          className="px-1.5 py-0.5 rounded text-[10px] font-semibold"
          style={{ background: severity.color + "22", color: severity.color }}
        >
          {severity.label}
        </span>
      </div>
    </div>
  );
};

/* ── Component ── */

export const AnalysisRadarChart: React.FC<AnalysisRadarChartProps> = ({
  analysis,
  variant = "main",
  className,
}) => {
  const data = useMemo(() => {
    if (variant === "humanization" && analysis.humanizationDetection) {
      const hd = analysis.humanizationDetection;
      return [
        { metric: "Variation syntaxique", value: hd.syntacticVariationScore },
        { metric: "Diversité lexicale", value: hd.lexicalDiversityScore },
        { metric: "Rythme phrases", value: hd.sentenceRhythmScore },
        { metric: "Variance §", value: hd.paragraphVarianceScore },
        { metric: "Phrases IA", value: hd.aiPhraseDensity },
        { metric: "Connecteurs", value: hd.connectorOveruseScore },
        { metric: "Tonalité", value: hd.toneVariationScore },
        { metric: "Marqueurs perso.", value: hd.personalMarkerScore },
      ];
    }

    return [
      { metric: "Burstiness", value: analysis.burstinessScore },
      { metric: "Transitions", value: analysis.transitionScore },
      { metric: "Voix", value: analysis.voiceScore },
      { metric: "Vocabulaire", value: analysis.vocabularyScore },
      { metric: "Structure", value: analysis.structureScore },
      { metric: "Style", value: analysis.styleScore },
      { metric: "SUCKS", value: analysis.sucksScore },
    ];
  }, [analysis, variant]);

  const avgScore = useMemo(
    () => Math.round(data.reduce((s, d) => s + d.value, 0) / data.length),
    [data],
  );

  return (
    <div className={className}>
      <div className="flex items-center justify-between mb-2">
        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          {variant === "humanization" ? "Profil humanisation" : "Profil radar"}
        </h4>
        <span className="text-xs font-machine text-muted-foreground">
          moy.{" "}
          <span
            className={
              avgScore >= 70
                ? "text-destructive"
                : avgScore >= 45
                  ? "text-warning"
                  : "text-success"
            }
          >
            {avgScore}%
          </span>
        </span>
      </div>
      <ResponsiveContainer width="100%" height={280}>
        <RadarChart data={data} cx="50%" cy="50%" outerRadius="68%">
          <PolarGrid
            stroke={CHART_COLORS.grid}
            strokeDasharray="3 3"
            gridType="polygon"
          />
          <PolarAngleAxis
            dataKey="metric"
            tick={{
              fill: CHART_COLORS.label,
              fontSize: 10,
              fontFamily: "'DM Mono', monospace",
            }}
            tickLine={false}
          />
          <PolarRadiusAxis
            angle={90}
            domain={[0, 100]}
            tick={false}
            axisLine={false}
          />
          {/* Threshold zone at 45% */}
          <Radar
            name="Seuil"
            dataKey={() => 45}
            stroke={CHART_COLORS.threshold}
            fill="none"
            strokeDasharray="4 4"
            strokeWidth={1}
            opacity={0.3}
            isAnimationActive={false}
          />
          {/* Actual data */}
          <Radar
            name="Scores"
            dataKey="value"
            stroke={CHART_COLORS.stroke}
            fill={CHART_COLORS.fill}
            strokeWidth={2}
            dot={{
              r: 4,
              fill: CHART_COLORS.dot,
              stroke: "hsl(var(--background))",
              strokeWidth: 2,
            }}
            activeDot={{
              r: 6,
              fill: CHART_COLORS.dot,
              stroke: "#fff",
              strokeWidth: 2,
            }}
            animationDuration={800}
            animationEasing="ease-out"
          />
          <Tooltip content={<CustomTooltip />} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
};

export default AnalysisRadarChart;