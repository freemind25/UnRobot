import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw, TrendingUp, Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { computeEvolution, type EvolutionResult, type DimensionTrend } from "@/lib/evolutionEngine";

const Sparkline: React.FC<{
  values: number[];
  width?: number;
  height?: number;
  color?: string;
}> = ({ values, width = 120, height = 32, color = "currentColor" }) => {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const points = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * width;
      const y = height - ((v - min) / range) * (height - 4) - 2;
      return `${x},${y}`;
    })
    .join(" ");
  return (
    <svg width={width} height={height} className="inline-block">
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

function fmtMonth(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("fr-FR", { month: "short", year: "2-digit" });
  } catch {
    return iso;
  }
}

function TrendArrow({ trend }: { trend: DimensionTrend["trend"] }) {
  const cls =
    trend === "up"
      ? "text-emerald-500"
      : trend === "down"
        ? "text-red-400"
        : "text-muted-foreground";
  const arrow = trend === "up" ? "↑" : trend === "down" ? "↓" : "→";
  return <span className={`font-mono text-sm font-bold ${cls}`}>{arrow}</span>;
}

function DimensionRow({ dt }: { dt: DimensionTrend }) {
  const sparkColor =
    dt.trend === "up"
      ? "#10b981"
      : dt.trend === "down"
        ? "#f87171"
        : "currentColor";
  const changeStr =
    dt.change > 0 ? `+${dt.change}%` : dt.change < 0 ? `${dt.change}%` : "0%";

  return (
    <div className="flex items-center gap-3 rounded-md border border-border bg-background/40 px-3 py-2.5">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium font-machine text-foreground truncate">
            {dt.label}
          </span>
          <TrendArrow trend={dt.trend} />
          <span
            className={`text-[11px] font-mono ${
              dt.change > 0
                ? "text-emerald-500"
                : dt.change < 0
                  ? "text-red-400"
                  : "text-muted-foreground"
            }`}
          >
            {changeStr}
          </span>
          <span className="ml-auto text-[11px] font-mono text-muted-foreground tabular-nums">
            {dt.lastValue.toFixed(1)}
          </span>
        </div>
        <Sparkline values={dt.values.map((v) => v.value)} color={sparkColor} />
      </div>
    </div>
  );
}

export const EvolutionPanel: React.FC = () => {
  const [data, setData] = useState<EvolutionResult | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const result = await computeEvolution();
    setData(result);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="p-6 rounded-lg border border-border bg-card/80 animate-pulse">
        <div className="h-4 w-48 bg-muted rounded mb-3" />
        <div className="h-2 w-full bg-muted rounded" />
      </div>
    );
  }

  if (!data || !data.hasEnoughData) {
    return (
      <div className="p-6 rounded-lg border border-border bg-card/50 text-center">
        <Activity className="w-7 h-7 text-muted-foreground/40 mx-auto mb-2" />
        <p className="text-xs text-muted-foreground font-human">
          Enregistrez au moins 2 empreintes pour suivre votre évolution.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3 p-4 rounded-lg border border-border bg-card/50">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-signal" />
            <span className="text-sm font-medium font-machine">
              Évolution de votre style
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground mt-0.5 font-machine">
            {fmtMonth(data.period.start)} → {fmtMonth(data.period.end)}{" "}
            <span className="ml-1">({data.fingerprints.length} empreintes)</span>
          </p>
        </div>
        <Button size="sm" variant="ghost" onClick={load}>
          <RefreshCw className="w-3.5 h-3.5" />
        </Button>
      </div>

      {/* Overall change */}
      <div className="flex items-center gap-2 rounded-md border border-signal/30 bg-signal/5 px-3 py-2">
        <TrendingUp className="w-4 h-4 text-signal" />
        <span className="text-xs font-machine text-foreground">Évolution globale</span>
        <span className="ml-auto text-sm font-bold font-machine text-signal">
          {data.overallChange}%
        </span>
      </div>

      {/* Dimension sparklines */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {data.dimensionTrends.map((dt) => (
          <DimensionRow key={dt.dimension} dt={dt} />
        ))}
      </div>
    </div>
  );
};