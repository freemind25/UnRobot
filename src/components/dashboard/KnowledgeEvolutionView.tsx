/**
 * Knowledge Evolution View — Dashboard showing knowledge evolution over time.
 *
 * Sections:
 * 1. Summary Header (4 stat cards + drift badge)
 * 2. Evolution Timeline Chart (multi-line chart of top evolutions)
 * 3. Top Evolutions Detail Grid (expandable cards with sparklines)
 * 4. Recent Changes (list of recent value changes)
 */

import { useMemo, useState } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine,
} from 'recharts';
import type { TooltipProps } from 'recharts';
import {
  TrendingUp, TrendingDown, Minus, AlertTriangle, Activity, Clock, BarChart3,
  ChevronDown, ChevronUp, ShieldAlert, Zap, Eye, ArrowRight,
} from 'lucide-react';
import {
  getEvolutionDashboardData,
  type EvolutionDashboardData,
  type TopEvolutionMetric,
} from '@/lib/observatory/evolutionStore';

// ===========================================================================
// Constants
// ===========================================================================

const LINE_COLORS = [
  '#6B4FBB', '#C17F4A', '#22C55E', '#EF4444', '#3B82F6', '#F59E0B',
  '#8B5CF6', '#EC4899', '#14B8A6', '#F97316', '#06B6D4', '#84CC16',
];

// ===========================================================================
// Custom Tooltip
// ===========================================================================

const EvolutionTooltip = ({ active, payload, label }: TooltipProps<number, string>) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-popover border border-border rounded-md px-3 py-2 text-xs shadow-lg max-w-xs">
      <div className="font-medium mb-1 text-muted-foreground">v{label}</div>
      {payload.map((entry, i) => (
        <div key={i} className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: entry.color }} />
          <span className="truncate">{entry.name}:</span>
          <span className="font-mono ml-auto">{Number(entry.value ?? 0).toFixed(2)}</span>
        </div>
      ))}
    </div>
  );
};

// ===========================================================================
// Helpers
// ===========================================================================

function trendIcon(trend: TopEvolutionMetric['trend']) {
  switch (trend) {
    case 'improving':
      return <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />;
    case 'degrading':
      return <TrendingDown className="w-3.5 h-3.5 text-red-400" />;
    case 'stable':
      return <Minus className="w-3.5 h-3.5 text-zinc-400" />;
    default:
      return <Minus className="w-3.5 h-3.5 text-muted-foreground" />;
  }
}

function sparklineColor(trend: TopEvolutionMetric['trend']): string {
  switch (trend) {
    case 'improving': return '#22C55E';
    case 'degrading': return '#EF4444';
    default: return '#71717A';
  }
}

// ===========================================================================
// Section 1: Summary Header
// ===========================================================================

function SummaryHeader({ data }: { data: EvolutionDashboardData }) {
  const { trends } = data.summary;

  const cards = [
    { label: 'Amélioration', count: trends.improving, color: 'text-emerald-400', icon: <TrendingUp className="w-4 h-4" />, borderColor: 'border-emerald-500/30' },
    { label: 'Stable', count: trends.stable, color: 'text-zinc-400', icon: <Minus className="w-4 h-4" />, borderColor: 'border-zinc-500/30' },
    { label: 'Dégradation', count: trends.degrading, color: 'text-red-400', icon: <TrendingDown className="w-4 h-4" />, borderColor: 'border-red-500/30' },
    { label: 'Insuffisant', count: trends.insufficient, color: 'text-muted-foreground', icon: <Minus className="w-4 h-4" />, borderColor: 'border-border' },
  ];

  return (
    <div>
      <div className="text-xs font-medium text-muted-foreground mb-3 flex items-center gap-2">
        <BarChart3 className="w-3.5 h-3.5" />
        Résumé des tendances
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {cards.map((c) => (
          <div
            key={c.label}
            className={`rounded-lg border ${c.borderColor} bg-card/50 p-4`}
          >
            <div className="flex items-center gap-2 mb-1">
              <span className={c.color}>{c.icon}</span>
              <span className="text-xs text-muted-foreground">{c.label}</span>
            </div>
            <span className={`text-2xl font-mono font-bold ${c.color}`}>{c.count}</span>
          </div>
        ))}
      </div>
      <div className="mt-3">
        <span
          className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border ${
            data.driftAlerts.length > 0
              ? 'border-red-500/30 bg-red-500/10 text-red-400'
              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
          }`}
        >
          <AlertTriangle className="w-3 h-3" />
          Dérives détectées : {data.driftAlerts.length}
        </span>
      </div>
    </div>
  );
}

// ===========================================================================
// Section 2: Evolution Timeline Chart
// ===========================================================================

function EvolutionTimelineChart({ data }: { data: EvolutionDashboardData }) {
  // Build a unified dataset keyed by version
  const versionMap = useMemo(() => {
    const map = new Map<string, Record<string, number>>();
    for (const evo of data.topEvolutions) {
      for (const pt of evo.timeline) {
        if (!map.has(pt.version)) map.set(pt.version, {});
        map.get(pt.version)![evo.metricId] = pt.value;
      }
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([version, values]) => ({ version, ...values }));
  }, [data.topEvolutions]);

  return (
    <div>
      <div className="text-xs font-medium text-muted-foreground mb-3 flex items-center gap-2">
        <Activity className="w-3.5 h-3.5" />
        Chronologie d'évolution
      </div>
      <div className="rounded-lg border border-border bg-card/50 p-4">
        <ResponsiveContainer width="100%" height={320}>
          <LineChart data={versionMap} margin={{ top: 10, right: 10, left: 0, bottom: 40 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border, #27272a)" opacity={0.5} />
            <XAxis
              dataKey="version"
              tick={{ fontSize: 10, fill: 'var(--color-muted-foreground, #a1a1aa)' }}
              angle={-45}
              textAnchor="end"
              height={50}
              tickFormatter={(v: string) => v}
            />
            <YAxis
              tick={{ fontSize: 10, fill: 'var(--color-muted-foreground, #a1a1aa)' }}
              width={40}
            />
            <Tooltip content={<EvolutionTooltip />} />
            <ReferenceLine y={50} stroke="#71717A" strokeDasharray="6 4" opacity={0.5} />
            {data.topEvolutions.map((evo, idx) => (
              <Line
                key={evo.metricId}
                type="monotone"
                dataKey={evo.metricId}
                name={evo.label}
                stroke={LINE_COLORS[idx % LINE_COLORS.length]}
                strokeWidth={1.5}
                dot={false}
                connectNulls
              />
            ))}
          </LineChart>
        </ResponsiveContainer>

        {/* Legend — 2 rows of 6 */}
        <div className="mt-2 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-x-4 gap-y-1">
          {data.topEvolutions.map((evo, idx) => (
            <div key={evo.metricId} className="flex items-center gap-1.5 text-[11px] text-muted-foreground truncate">
              <div
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: LINE_COLORS[idx % LINE_COLORS.length] }}
              />
              <span className="truncate">{evo.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ===========================================================================
// Section 3: Top Evolutions Detail Grid
// ===========================================================================

function Sparkline({ evo }: { evo: TopEvolutionMetric }) {
  const color = sparklineColor(evo.trend);
  return (
    <ResponsiveContainer width="100%" height={40}>
      <LineChart data={evo.timeline} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
        <Line
          type="monotone"
          dataKey="value"
          stroke={color}
          strokeWidth={1.5}
          dot={false}
          connectNulls
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

function EvolutionCard({
  evo,
  expanded,
  onToggle,
}: {
  evo: TopEvolutionMetric;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <div
      className={`rounded-lg border border-border bg-card/50 transition-colors ${
        expanded ? 'ring-1 ring-[var(--color-signal,#6B4FBB)]' : ''
      }`}
    >
      <div
        className="p-4 cursor-pointer select-none"
        onClick={onToggle}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onToggle(); }}
        aria-expanded={expanded}
      >
        {/* Header row */}
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="flex items-center gap-2 min-w-0">
            {trendIcon(evo.trend)}
            <span className="text-xs font-medium truncate">{evo.metricId}</span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {expanded ? (
              <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
            )}
          </div>
        </div>

        {/* Value range */}
        <div className="text-[11px] text-muted-foreground mb-1">
          {evo.valueRange.min.toFixed(2)} → {evo.valueRange.max.toFixed(2)}{' '}
          <span className="text-[10px]">(Δ {evo.valueRange.delta.toFixed(2)})</span>
        </div>

        {/* Latest value + version count */}
        <div className="flex items-center justify-between">
          <span className="text-sm font-mono font-bold">{evo.latestValue.toFixed(2)}</span>
          <span className="text-[11px] text-muted-foreground flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {evo.totalVersions} version{evo.totalVersions !== 1 ? 's' : ''}
          </span>
        </div>

        {/* Drift badge */}
        {evo.isDrifting && (
          <div className="mt-2 inline-flex items-center gap-1 text-[11px] text-red-400 bg-red-500/10 border border-red-500/30 rounded px-2 py-0.5">
            <AlertTriangle className="w-3 h-3" />
            Dérive : {(evo.driftMagnitude * 100).toFixed(1)}%
          </div>
        )}

        {/* Sparkline */}
        <div className="mt-2">
          <Sparkline evo={evo} />
        </div>
      </div>

      {/* Expanded detail: full timeline table */}
      {expanded && (
        <div className="border-t border-border px-4 pb-4 pt-2">
          <div className="text-[11px] text-xs font-medium text-muted-foreground mb-2 flex items-center gap-2">
            <Eye className="w-3 h-3" />
            Historique complet
          </div>
          <div className="max-h-48 overflow-y-auto">
            <table className="w-full text-[11px]">
              <thead>
                <tr className="text-muted-foreground border-b border-border">
                  <th className="text-left py-1 pr-2 font-medium">Version</th>
                  <th className="text-left py-1 pr-2 font-medium">Horodatage</th>
                  <th className="text-right py-1 pr-2 font-medium">Valeur</th>
                  <th className="text-left py-1 pr-2 font-medium">Source</th>
                  <th className="text-left py-1 font-medium">Raison</th>
                </tr>
              </thead>
              <tbody>
                {evo.timeline.map((pt, i) => (
                  <tr key={i} className="border-b border-border/50 last:border-0">
                    <td className="py-1 pr-2 font-mono">{pt.version}</td>
                    <td className="py-1 pr-2 text-muted-foreground">
                      {new Date(pt.timestamp).toLocaleDateString('fr-FR')}
                    </td>
                    <td className="py-1 pr-2 font-mono text-right">{pt.value.toFixed(2)}</td>
                    <td className="py-1 pr-2 text-muted-foreground">—</td>
                    <td className="py-1 text-muted-foreground truncate max-w-[120px]">—</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function TopEvolutionsGrid({ data }: { data: EvolutionDashboardData }) {
  const [selectedMetric, setSelectedMetric] = useState<string | null>(null);

  return (
    <div>
      <div className="text-xs font-medium text-muted-foreground mb-3 flex items-center gap-2">
        <Zap className="w-3.5 h-3.5" />
        Évolutions principales
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {data.topEvolutions.map((evo) => (
          <EvolutionCard
            key={evo.metricId}
            evo={evo}
            expanded={selectedMetric === evo.metricId}
            onToggle={() =>
              setSelectedMetric((prev) => (prev === evo.metricId ? null : evo.metricId))
            }
          />
        ))}
      </div>
    </div>
  );
}

// ===========================================================================
// Section 4: Recent Changes
// ===========================================================================

function RecentChanges({ data }: { data: EvolutionDashboardData }) {
  const { recentChanges } = data.summary;

  if (recentChanges.length === 0) {
    return (
      <div>
        <div className="text-xs font-medium text-muted-foreground mb-3 flex items-center gap-2">
          <ShieldAlert className="w-3.5 h-3.5" />
          Changements récents
        </div>
        <div className="rounded-lg border border-border bg-card/50 p-4 text-xs text-muted-foreground">
          Aucun changement récent détecté.
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="text-xs font-medium text-muted-foreground mb-3 flex items-center gap-2">
        <ShieldAlert className="w-3.5 h-3.5" />
        Changements récents
      </div>
      <div className="rounded-lg border border-border bg-card/50 p-4 space-y-1.5 max-h-64 overflow-y-auto">
        {recentChanges.map((change, i) => {
          const improved = change.to > change.from;
          const degraded = change.to < change.from;
          return (
            <div key={i} className="flex items-center gap-2 text-[11px]">
              <span className="font-medium truncate min-w-0">{change.metricId}</span>
              <span className="text-muted-foreground shrink-0">:</span>
              <span className="font-mono text-muted-foreground shrink-0">{change.from.toFixed(2)}</span>
              <ArrowRight className={`w-3 h-3 shrink-0 ${improved ? 'text-emerald-400' : degraded ? 'text-red-400' : 'text-zinc-400'}`} />
              <span className="font-mono shrink-0">{change.to.toFixed(2)}</span>
              <span className="text-muted-foreground ml-auto shrink-0 text-[10px]">
                v{change.version}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ===========================================================================
// Main Component
// ===========================================================================

export default function KnowledgeEvolutionView() {
  const data = useMemo(() => getEvolutionDashboardData(), []);

  return (
    <div className="space-y-6">
      {/* Section 1: Summary Header */}
      <SummaryHeader data={data} />

      {/* Section 2: Evolution Timeline Chart */}
      <EvolutionTimelineChart data={data} />

      {/* Section 3: Top Evolutions Detail Grid */}
      <TopEvolutionsGrid data={data} />

      {/* Section 4: Recent Changes */}
      <RecentChanges data={data} />
    </div>
  );
}