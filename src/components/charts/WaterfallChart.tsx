"use client";

import React, { useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  CartesianGrid,
  ReferenceLine,
} from "recharts";

/* ── Types ── */

interface ContributionEntry {
  id: string;
  label: string;
  score: number;
  weight: number;
  contribution: number;
}

interface WaterfallChartProps {
  contributions: ContributionEntry[];
  className?: string;
}

/* ── Helpers ── */

function scoreColor(value: number): string {
  if (value >= 70) return "#ef4444";
  if (value >= 30) return "#f59e0b";
  return "#22c55e";
}

/* ── Custom Tooltip ── */

interface WaterfallTooltipPayload {
  name: string;
  value: number;
  payload: {
    id: string;
    label: string;
    score: number;
    weight: number;
    contribution: number;
    isTotal?: boolean;
  };
}

const WaterfallTooltip: React.FC<{
  active?: boolean;
  payload?: WaterfallTooltipPayload[];
}> = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;

  return (
    <div className="rounded-lg border px-3 py-2 text-xs shadow-lg bg-popover text-popover-foreground">
      <div className="font-medium">{d.label}</div>
      <div className="flex flex-col gap-0.5 mt-1 font-machine">
        <div className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">Score brut</span>
          <span
            className="font-bold text-base"
            style={{ color: scoreColor(d.score) }}
          >
            {d.score}%
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">Pondération</span>
          <span>{d.weight.toFixed(3)}</span>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-border pt-1 mt-0.5">
          <span className="text-muted-foreground">Contribution</span>
          <span className="font-bold">
            {d.contribution > 0 ? "+" : ""}
            {d.contribution.toFixed(2)}
          </span>
        </div>
      </div>
    </div>
  );
};

/* ── Component ── */

export const WaterfallChart: React.FC<WaterfallChartProps> = ({
  contributions,
  className,
}) => {
  const { data, total } = useMemo(() => {
    const sorted = [...contributions].sort(
      (a, b) => Math.abs(b.contribution) - Math.abs(a.contribution),
    );

    const sum = sorted.reduce((s, c) => s + c.contribution, 0);

    const entries = [
      ...sorted.map((c) => ({
        id: c.id,
        label: c.label,
        score: c.score,
        weight: c.weight,
        contribution: c.contribution,
        isTotal: false,
      })),
      {
        id: "__total__",
        label: "Total composite",
        score: 0,
        weight: 0,
        contribution: sum,
        isTotal: true,
      },
    ];

    return { data: entries, total: sum };
  }, [contributions]);

  const xDomain = useMemo(() => {
    if (data.length === 0) return [0, 1];
    const minVal = Math.min(0, ...data.map((d) => d.contribution));
    const maxVal = Math.max(0, ...data.map((d) => d.contribution));
    const padding = Math.max((maxVal - minVal) * 0.15, 0.5);
    return [Math.floor(minVal - padding), Math.ceil(maxVal + padding)];
  }, [data]);

  return (
    <div className={className}>
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          Contributions des modules
        </h4>
        <span
          className="text-[10px] px-2 py-0.5 rounded-full font-machine font-bold"
          style={{
            background: total > 0 ? "#22c55e18" : total < 0 ? "#ef444418" : "#f59e0b18",
            color: total > 0 ? "#22c55e" : total < 0 ? "#ef4444" : "#f59e0b",
          }}
        >
          {total > 0 ? "+" : ""}
          {total.toFixed(2)}
        </span>
      </div>

      <ResponsiveContainer width="100%" height={data.length * 28 + 20}>
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 0, right: 55, left: 8, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            horizontal={false}
            stroke="hsl(var(--border))"
          />
          <XAxis
            type="number"
            domain={xDomain}
            tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="label"
            tick={{
              fontSize: 10,
              fill: "hsl(var(--muted-foreground))",
              fontFamily: "'DM Mono', monospace",
            }}
            axisLine={false}
            tickLine={false}
            width={120}
          />
          <Tooltip
            content={<WaterfallTooltip />}
            cursor={{ fill: "hsl(var(--accent))" }}
          />
          <ReferenceLine
            x={0}
            stroke="hsl(var(--muted-foreground))"
            strokeWidth={1.5}
          />
          <Bar
            dataKey="contribution"
            radius={4}
            animationDuration={600}
            animationEasing="ease-out"
          >
            {data.map((entry, index) => (
              <Cell
                key={index}
                fill={
                  entry.isTotal
                    ? "hsl(var(--muted-foreground))"
                    : scoreColor(entry.score)
                }
                opacity={entry.isTotal ? 0.5 : 0.85}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export default WaterfallChart;