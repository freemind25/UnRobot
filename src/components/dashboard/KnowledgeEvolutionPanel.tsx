/**
 * KnowledgeEvolutionPanel — Observatory Phase 5
 *
 * Visualise l'évolution de la base de connaissances linguistiques d'UnRobot
 * au fil des versions : patterns, seuils, métriques.
 *
 * Trois sous-onglets :
 *  - Vue d'ensemble : KPIs + tendance + domaine le plus modifié
 *  - Timeline       : graphique multi-ligne de l'évolution des compteurs
 *  - Changements    : journal détaillé des modifications entre versions
 */

import React, { useMemo, useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
  BarChart,
  Bar,
  Cell,
} from "recharts";
import {
  GitBranch,
  TrendingUp,
  TrendingDown,
  Minus,
  Layers,
  Clock,
  Activity,
  Plus,
  MinusIcon,
  ArrowUpDown,
} from "lucide-react";
import {
  useKnowledgeEvolutionStore,
  type EvolutionViewTab,
} from "@/lib/observatory/knowledgeEvolutionStore";
import type { KnowledgeChange } from "@/lib/observatory/knowledgeEvolution";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const SUB_TABS: { id: EvolutionViewTab; label: string; icon: React.ReactNode }[] = [
  { id: "overview", label: "Vue d'ensemble", icon: <Activity className="w-3.5 h-3.5" /> },
  { id: "timeline", label: "Timeline", icon: <Clock className="w-3.5 h-3.5" /> },
  { id: "changes", label: "Changements", icon: <GitBranch className="w-3.5 h-3.5" /> },
];

/** Labels français pour les types de changement */
const CHANGE_TYPE_LABELS: Record<string, string> = {
  pattern_added: "Pattern ajouté",
  pattern_removed: "Pattern supprimé",
  threshold_changed: "Seuil modifié",
  weight_changed: "Poids modifié",
};

/** Icônes pour les types de changement */
function changeIcon(type: string): React.ReactNode {
  switch (type) {
    case "pattern_added":
      return <Plus className="w-3 h-3 text-green-400" />;
    case "pattern_removed":
      return <MinusIcon className="w-3 h-3 text-red-400" />;
    case "threshold_changed":
      return <ArrowUpDown className="w-3 h-3 text-amber-400" />;
    case "weight_changed":
      return <ArrowUpDown className="w-3 h-3 text-blue-400" />;
    default:
      return <Minus className="w-3 h-3 text-muted-foreground" />;
  }
}

/** Couleurs des lignes du graphique timeline */
const LINE_COLORS = {
  patternCount: "#f59e0b",  // amber
  thresholdCount: "#3b82f6", // blue
  metricCount: "#8b5cf6",   // violet
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString("fr-FR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function formatNumber(n: number): string {
  return n.toLocaleString("fr-FR");
}

/** Retourne un badge coloré pour la tendance */
function trendBadge(trend: string): { label: string; className: string } {
  switch (trend) {
    case "expanding":
      return { label: "En expansion", className: "bg-green-500/10 text-green-400 border-green-500/30" };
    case "contracting":
      return { label: "En contraction", className: "bg-red-500/10 text-red-400 border-red-500/30" };
    default:
      return { label: "Stable", className: "bg-secondary text-muted-foreground border-border" };
  }
}

/** Icône de tendance */
function trendIcon(trend: string): React.ReactNode {
  switch (trend) {
    case "expanding":
      return <TrendingUp className="w-4 h-4 text-green-400" />;
    case "contracting":
      return <TrendingDown className="w-4 h-4 text-red-400" />;
    default:
      return <Minus className="w-4 h-4 text-muted-foreground" />;
  }
}

// ---------------------------------------------------------------------------
// Tooltip personnalisé
// ---------------------------------------------------------------------------

interface ChartTooltipProps {
  active?: boolean;
  payload?: Array<{ value: number; name: string; dataKey?: string; color?: string }>;
  label?: string;
}

function EvolutionTooltip({ active, payload, label }: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs shadow-md">
      {label && <p className="text-muted-foreground mb-0.5 font-mono">{label}</p>}
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color }} className="font-medium">
          {p.name ?? p.dataKey ?? ""} : {formatNumber(p.value)}
        </p>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-component: Overview
// ---------------------------------------------------------------------------

function OverviewTab() {
  const { summary, evolutionPoints } = useKnowledgeEvolutionStore();
  const badge = trendBadge(summary.trend);

  // KPI data for the bar chart
  const kpiData = useMemo(
    () => [
      { name: "Patterns", value: summary.totalPatterns, color: LINE_COLORS.patternCount },
      { name: "Seuils", value: summary.totalThresholds, color: LINE_COLORS.thresholdCount },
      { name: "Métriques", value: summary.totalMetrics, color: LINE_COLORS.metricCount },
    ],
    [summary.totalPatterns, summary.totalThresholds, summary.totalMetrics],
  );

  // Growth deltas (comparing first → last point)
  const growth = useMemo(() => {
    const pts = summary.evolutionPoints;
    if (pts.length < 2) return null;
    const first = pts[0];
    const last = pts[pts.length - 1];
    return {
      patterns: last.patternCount - first.patternCount,
      thresholds: last.thresholdCount - first.thresholdCount,
      metrics: last.metricCount - first.metricCount,
    };
  }, [summary.evolutionPoints]);

  // Total changes across all points
  const totalChanges = useMemo(
    () =>
      summary.evolutionPoints.reduce((sum, p) => sum + p.changes.length, 0),
    [summary.evolutionPoints],
  );

  return (
    <div className="space-y-4">
      {/* KPI cards row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {/* Patterns */}
        <div className="rounded-lg border border-border bg-card/50 p-3 flex flex-col gap-1">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Layers className="w-3.5 h-3.5" />
            <span>Patterns</span>
          </div>
          <div className="flex items-end justify-between gap-2">
            <span className="text-2xl font-bold text-amber-400">
              {formatNumber(summary.totalPatterns)}
            </span>
            {growth && growth.patterns !== 0 && (
              <span
                className={`flex items-center gap-0.5 text-xs font-medium ${
                  growth.patterns > 0 ? "text-green-400" : "text-red-400"
                }`}
              >
                {growth.patterns > 0 ? (
                  <TrendingUp className="w-3 h-3" />
                ) : (
                  <TrendingDown className="w-3 h-3" />
                )}
                {growth.patterns > 0 ? "+" : ""}
                {growth.patterns}
              </span>
            )}
          </div>
        </div>

        {/* Thresholds */}
        <div className="rounded-lg border border-border bg-card/50 p-3 flex flex-col gap-1">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ArrowUpDown className="w-3.5 h-3.5" />
            <span>Seuils</span>
          </div>
          <div className="flex items-end justify-between gap-2">
            <span className="text-2xl font-bold text-blue-400">
              {formatNumber(summary.totalThresholds)}
            </span>
            {growth && growth.thresholds !== 0 && (
              <span
                className={`flex items-center gap-0.5 text-xs font-medium ${
                  growth.thresholds > 0 ? "text-green-400" : "text-red-400"
                }`}
              >
                {growth.thresholds > 0 ? (
                  <TrendingUp className="w-3 h-3" />
                ) : (
                  <TrendingDown className="w-3 h-3" />
                )}
                {growth.thresholds > 0 ? "+" : ""}
                {growth.thresholds}
              </span>
            )}
          </div>
        </div>

        {/* Metrics */}
        <div className="rounded-lg border border-border bg-card/50 p-3 flex flex-col gap-1">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Activity className="w-3.5 h-3.5" />
            <span>Métriques</span>
          </div>
          <div className="flex items-end justify-between gap-2">
            <span className="text-2xl font-bold text-violet-400">
              {formatNumber(summary.totalMetrics)}
            </span>
            {growth && growth.metrics !== 0 && (
              <span
                className={`flex items-center gap-0.5 text-xs font-medium ${
                  growth.metrics > 0 ? "text-green-400" : "text-red-400"
                }`}
              >
                {growth.metrics > 0 ? (
                  <TrendingUp className="w-3 h-3" />
                ) : (
                  <TrendingDown className="w-3 h-3" />
                )}
                {growth.metrics > 0 ? "+" : ""}
                {growth.metrics}
              </span>
            )}
          </div>
        </div>

        {/* Trend */}
        <div className="rounded-lg border border-border bg-card/50 p-3 flex flex-col gap-1">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <GitBranch className="w-3.5 h-3.5" />
            <span>Tendance</span>
          </div>
          <div className="flex items-end justify-between gap-2">
            <span className={`text-[10px] px-1.5 py-0.5 rounded border ${badge.className} font-medium`}>
              {badge.label}
            </span>
            {trendIcon(summary.trend)}
          </div>
          <div className="text-[10px] text-muted-foreground mt-0.5">
            {totalChanges > 0
              ? `${totalChanges} changement(s) au total`
              : "Aucun changement"}
          </div>
        </div>
      </div>

      {/* Bar chart: current state */}
      {kpiData.some((d) => d.value > 0) && (
        <div className="rounded-lg border border-border bg-card/50 p-3">
          <h3 className="text-sm font-medium text-foreground mb-3">
            État actuel des connaissances
          </h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={kpiData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11, fill: "var(--color-muted-foreground, #888)" }}
                axisLine={{ stroke: "var(--color-border, #333)" }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "var(--color-muted-foreground, #888)" }}
                axisLine={{ stroke: "var(--color-border, #333)" }}
                tickLine={false}
              />
              <Tooltip content={<EvolutionTooltip />} />
              <Bar dataKey="value" name="Nombre" radius={[4, 4, 0, 0]} maxBarSize={64}>
                {kpiData.map((entry, index) => (
                  <Cell key={index} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Most changed area */}
      {summary.mostChangedArea !== "aucune" && evolutionPoints.length >= 2 && (
        <div className="p-3 rounded-lg border border-border bg-card/50">
          <h3 className="text-sm font-medium text-foreground mb-1">
            Domaine le plus modifié
          </h3>
          <p className="text-xs text-muted-foreground">
            {summary.mostChangedArea.charAt(0).toUpperCase() + summary.mostChangedArea.slice(1)} —{" "}
            le domaine ayant subi le plus grand nombre de modifications entre les versions.
          </p>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-component: Timeline
// ---------------------------------------------------------------------------

function TimelineTab() {
  const { summary } = useKnowledgeEvolutionStore();
  const { evolutionPoints } = summary;

  // Data for the multi-line chart
  const chartData = useMemo(
    () =>
      evolutionPoints.map((p) => ({
        name: p.version,
        patterns: p.patternCount,
        seuils: p.thresholdCount,
        métriques: p.metricCount,
        timestamp: p.timestamp,
      })),
    [evolutionPoints],
  );

  if (evolutionPoints.length < 2) {
    return (
      <div className="text-center py-12 text-muted-foreground text-sm">
        <Clock className="w-8 h-8 mx-auto mb-2 opacity-30" />
        Timeline disponible à partir de 2 snapshots
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Multi-line chart */}
      <div className="rounded-lg border border-border bg-card/50 p-3">
        <h3 className="text-sm font-medium text-foreground mb-3">
          Évolution des compteurs par version
        </h3>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={chartData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
            <XAxis
              dataKey="name"
              tick={{ fontSize: 10, fill: "var(--color-muted-foreground, #888)" }}
              axisLine={{ stroke: "var(--color-border, #333)" }}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: "var(--color-muted-foreground, #888)" }}
              axisLine={{ stroke: "var(--color-border, #333)" }}
              tickLine={false}
            />
            <Tooltip content={<EvolutionTooltip />} />
            <Legend
              wrapperStyle={{ fontSize: "11px", color: "var(--color-muted-foreground, #888)" }}
            />
            <Line
              type="monotone"
              dataKey="patterns"
              name="Patterns"
              stroke={LINE_COLORS.patternCount}
              strokeWidth={2}
              dot={{ r: 3, fill: LINE_COLORS.patternCount, strokeWidth: 0 }}
              activeDot={{ r: 5, fill: LINE_COLORS.patternCount, stroke: "var(--color-background, #fff)", strokeWidth: 2 }}
            />
            <Line
              type="monotone"
              dataKey="seuils"
              name="Seuils"
              stroke={LINE_COLORS.thresholdCount}
              strokeWidth={2}
              dot={{ r: 3, fill: LINE_COLORS.thresholdCount, strokeWidth: 0 }}
              activeDot={{ r: 5, fill: LINE_COLORS.thresholdCount, stroke: "var(--color-background, #fff)", strokeWidth: 2 }}
            />
            <Line
              type="monotone"
              dataKey="métriques"
              name="Métriques"
              stroke={LINE_COLORS.metricCount}
              strokeWidth={2}
              dot={{ r: 3, fill: LINE_COLORS.metricCount, strokeWidth: 0 }}
              activeDot={{ r: 5, fill: LINE_COLORS.metricCount, stroke: "var(--color-background, #fff)", strokeWidth: 2 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Version table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left text-muted-foreground p-2 font-medium">Version</th>
              <th className="text-right text-muted-foreground p-2 font-medium">Patterns</th>
              <th className="text-right text-muted-foreground p-2 font-medium">Seuils</th>
              <th className="text-right text-muted-foreground p-2 font-medium">Métriques</th>
              <th className="text-right text-muted-foreground p-2 font-medium">Date</th>
            </tr>
          </thead>
          <tbody>
            {evolutionPoints.map((p) => (
              <tr key={p.version + p.timestamp} className="border-b border-border/50 last:border-0">
                <td className="p-2 text-foreground font-medium font-mono text-xs">
                  {p.version}
                </td>
                <td className="p-2 text-right text-amber-400 font-medium">
                  {formatNumber(p.patternCount)}
                </td>
                <td className="p-2 text-right text-blue-400 font-medium">
                  {formatNumber(p.thresholdCount)}
                </td>
                <td className="p-2 text-right text-violet-400 font-medium">
                  {formatNumber(p.metricCount)}
                </td>
                <td className="p-2 text-right text-muted-foreground text-xs">
                  {formatDate(p.timestamp)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-component: Changes
// ---------------------------------------------------------------------------

function ChangesTab() {
  const { summary } = useKnowledgeEvolutionStore();
  const { evolutionPoints } = summary;

  // Flatten all changes with version context
  const allChanges = useMemo(() => {
    const flat: Array<
      KnowledgeChange & { version: string; timestamp: string }
    > = [];
    for (const point of evolutionPoints) {
      for (const change of point.changes) {
        flat.push({
          ...change,
          version: point.version,
          timestamp: point.timestamp,
        });
      }
    }
    // Most recent first
    return flat.reverse();
  }, [evolutionPoints]);

  if (allChanges.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground text-sm">
        <GitBranch className="w-8 h-8 mx-auto mb-2 opacity-30" />
        Aucun changement détecté entre les versions
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="text-xs text-muted-foreground mb-2">
        {allChanges.length} changement(s) détecté(s) sur {evolutionPoints.length} version(s)
      </div>
      {allChanges.map((change, i) => (
        <div
          key={`${change.version}-${change.type}-${change.target}-${i}`}
          className="p-3 rounded-lg border border-border bg-card/50 flex items-start gap-3"
        >
          {/* Icon */}
          <div className="mt-0.5 shrink-0">{changeIcon(change.type)}</div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-medium text-foreground">
                {CHANGE_TYPE_LABELS[change.type] ?? change.type}
              </span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-secondary text-muted-foreground">
                {change.version}
              </span>
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">
              {change.target}
              {change.before !== undefined && change.after !== undefined && (
                <span className="ml-2">
                  {formatNumber(change.before as number)}{" "}
                  <span className="text-foreground">→</span>{" "}
                  {formatNumber(change.after as number)}
                  <span className="ml-1 text-foreground font-medium">
                    ({change.after > change.before ? "+" : ""}
                    {((change.after as number) - (change.before as number)) > 0 ? "+" : ""}
                    {((change.after as number) - (change.before as number))})
                  </span>
                </span>
              )}
            </div>
          </div>

          {/* Timestamp */}
          <div className="text-[10px] text-muted-foreground whitespace-nowrap">
            {formatDate(change.timestamp)}
          </div>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

function KnowledgeEvolutionPanel() {
  const { hasData, activeTab, setActiveTab } = useKnowledgeEvolutionStore();

  const [localTab, setLocalTab] = useState<EvolutionViewTab>(activeTab);

  const handleTabChange = (tab: EvolutionViewTab) => {
    setLocalTab(tab);
    setActiveTab(tab);
  };

  React.useEffect(() => {
    setLocalTab(activeTab);
  }, [activeTab]);

  // Empty state
  if (!hasData) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        <GitBranch className="w-8 h-8 mx-auto mb-2 opacity-30" />
        <p className="text-sm">
          Aucune donnée d'évolution disponible
        </p>
        <p className="text-xs mt-1 text-muted-foreground/70">
          Les snapshots de connaissances sont capturés automatiquement lors des benchmarks
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Sub-tabs */}
      <div className="flex gap-1 border-b border-border pb-px overflow-x-auto">
        {SUB_TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => handleTabChange(t.id)}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition-colors border-b-2 -mb-px whitespace-nowrap ${
              localTab === t.id
                ? "border-[var(--color-signal)] text-[var(--color-signal)]"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {/* Content */}
      {localTab === "overview" && <OverviewTab />}
      {localTab === "timeline" && <TimelineTab />}
      {localTab === "changes" && <ChangesTab />}
    </div>
  );
}

export default KnowledgeEvolutionPanel;