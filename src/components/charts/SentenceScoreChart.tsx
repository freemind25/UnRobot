"use client";

import React, { useMemo } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  CartesianGrid,
} from "recharts";
import type { SentenceTimelineEntry } from "@/lib/forensicsV2";

/* ── Types ── */

interface SentenceScoreChartProps {
  entries: SentenceTimelineEntry[];
  className?: string;
}

/* ── Helpers ── */

function scoreToColor(v: number): string {
  if (v >= 70) return "#ef4444";
  if (v >= 45) return "#f59e0b";
  return "#22c55e";
}

function statusFromScore(v: number): string {
  if (v >= 70) return "Suspect";
  if (v >= 45) return "Ambigu";
  return "Naturel";
}

/* ── Custom Tooltip ── */

interface AreaTooltipEntry {
  value: number;
  payload: {
    sentenceId: number;
    aiScore: number;
    wordCount: number;
    patternCount: number;
    text: string;
  };
}

const AreaTooltip: React.FC<{ active?: boolean; payload?: AreaTooltipEntry[]; label?: string }> = ({
  active,
  payload,
  label,
}) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  const truncated = d.text.length > 80 ? d.text.slice(0, 80) + "..." : d.text;
  const color = scoreToColor(d.aiScore);

  return (
    <div className="rounded-lg border px-3 py-2 text-xs shadow-lg max-w-xs bg-popover text-popover-foreground">
      <div className="flex items-center gap-2 mb-1">
        <span className="font-machine text-muted-foreground">#{d.sentenceId + 1}</span>
        <span
          className="text-sm font-bold font-machine"
          style={{ color }}
        >
          {d.aiScore}%
        </span>
        <span
          className="px-1.5 py-0.5 rounded text-[10px] font-semibold"
          style={{ background: color + "22", color }}
        >
          {statusFromScore(d.aiScore)}
        </span>
      </div>
      <p className="text-[11px] text-muted-foreground leading-relaxed line-clamp-3">
        {truncated}
      </p>
      <div className="flex gap-3 mt-1 text-[10px] text-muted-foreground font-machine">
        <span>{d.wordCount} mots</span>
        {d.patternCount > 0 && (
          <span className="text-destructive">{d.patternCount} motif(s)</span>
        )}
      </div>
    </div>
  );
};

/* ── Component ── */

export const SentenceScoreChart: React.FC<SentenceScoreChartProps> = ({
  entries,
  className,
}) => {
  const data = useMemo(
    () =>
      entries.map((e) => ({
        sentenceId: e.sentenceId,
        aiScore: e.aiScore,
        wordCount: e.wordCount,
        patternCount: e.patternCount,
        text: e.text,
        label: `${e.sentenceId + 1}`,
      })),
    [entries],
  );

  const stats = useMemo(() => {
    if (data.length === 0) return { avg: 0, max: 0, flagged: 0, clean: 0 };
    const scores = data.map((d) => d.aiScore);
    return {
      avg: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
      max: Math.max(...scores),
      flagged: scores.filter((s) => s >= 70).length,
      clean: scores.filter((s) => s < 45).length,
    };
  }, [data]);

  if (entries.length === 0) return null;

  return (
    <div className={className}>
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          Courbe de détection par phrase
        </h4>
        <div className="flex items-center gap-2">
          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground font-machine">
            moy. {stats.avg}%
          </span>
          {stats.flagged > 0 && (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-destructive/15 text-destructive font-machine">
              {stats.flagged} suspect(s)
            </span>
          )}
        </div>
      </div>

      <ResponsiveContainer width="100%" height={200}>
        <AreaChart data={data} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
          <defs>
            <linearGradient id="scoreGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6B4FBB" stopOpacity={0.35} />
              <stop offset="100%" stopColor="#6B4FBB" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="hsl(var(--border))"
            vertical={false}
          />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            domain={[0, 100]}
            tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }}
            axisLine={false}
            tickLine={false}
            width={30}
          />
          {/* Threshold lines */}
          <ReferenceLine
            y={45}
            stroke="#f59e0b"
            strokeDasharray="4 4"
            strokeWidth={1}
            opacity={0.5}
            label={{
              value: "45%",
              position: "right",
              fill: "#f59e0b",
              fontSize: 9,
            }}
          />
          <ReferenceLine
            y={70}
            stroke="#ef4444"
            strokeDasharray="4 4"
            strokeWidth={1}
            opacity={0.5}
            label={{
              value: "70%",
              position: "right",
              fill: "#ef4444",
              fontSize: 9,
            }}
          />
          <Area
            type="monotone"
            dataKey="aiScore"
            stroke="#6B4FBB"
            strokeWidth={2}
            fill="url(#scoreGradient)"
            animationDuration={800}
            animationEasing="ease-out"
            dot={(props: Record<string, unknown>) => {
              const { cx, cy, payload } = props as {
                cx: number; cy: number;
                payload: { aiScore: number };
              };
              return (
                <circle
                  cx={cx}
                  cy={cy}
                  r={payload.aiScore >= 70 ? 5 : payload.aiScore >= 45 ? 4 : 3}
                  fill={scoreToColor(payload.aiScore)}
                  stroke="hsl(var(--background))"
                  strokeWidth={2}
                />
              );
            }}
            activeDot={{
              r: 6,
              fill: "#6B4FBB",
              stroke: "#fff",
              strokeWidth: 2,
            }}
          />
          <Tooltip content={<AreaTooltip />} />
        </AreaChart>
      </ResponsiveContainer>

      {/* Legend */}
      <div className="flex items-center gap-4 mt-2 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-success" /> &lt; 45% Naturel
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-warning" /> 45-70% Ambigu
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-destructive" /> &ge; 70% Suspect
        </span>
      </div>
    </div>
  );
};

export default SentenceScoreChart;