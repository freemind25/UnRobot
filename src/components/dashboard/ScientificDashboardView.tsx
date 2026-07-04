import { useMemo, useState, type ReactNode } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  Cell, Legend, PieChart, Pie,
} from 'recharts';
import type { TooltipContentProps } from 'recharts';
import {
  TrendingUp, TrendingDown, Minus, Shield, ShieldAlert, ShieldCheck,
  Activity, Zap, Brain, BarChart3, Target, AlertTriangle, CheckCircle2,
  XCircle, Clock, Database, Layers, GitCompareArrows, ChevronDown, ChevronUp,
} from 'lucide-react';
import { getDashboardData } from '@/lib/observatory/dashboardStore';
import type { ScientificDashboardData } from '@/lib/observatory/dashboardStore';

// ===========================================================================
// Custom Tooltip
// ===========================================================================

const BenchmarkTooltip = ({ active, payload, label }: TooltipContentProps<number, string>) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-popover border border-border rounded-md px-3 py-2 text-xs shadow-lg">
      <div className="font-medium mb-1">{label}</div>
      {payload.map((entry, i) => (
        <div key={i} className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
          <span className="text-muted-foreground">{entry.name}:</span>
          <span className="font-mono">{((Number(entry.value) || 0) * 100).toFixed(1)}%</span>
        </div>
      ))}
    </div>
  );
};

// ===========================================================================
// Color Constants (hex strings for recharts)
// ===========================================================================

const COLOR_PRECISION = '#6B4FBB';
const COLOR_RECALL = '#C17F4A';
const COLOR_F1 = '#22C55E';
const COLOR_AI = '#EF4444';
const COLOR_HUMAN = '#22C55E';
const COLOR_INDETERMINATE = '#71717A';
const COLOR_INSUFFICIENT = '#F59E0B';

// ===========================================================================
// Helpers
// ===========================================================================

function f1Color(value: number): string {
  if (value > 0.85) return 'text-emerald-400';
  if (value > 0.70) return 'text-amber-400';
  return 'text-red-400';
}

function severityColor(value: number): string {
  if (value < 0.05) return 'text-emerald-400';
  if (value < 0.15) return 'text-amber-400';
  return 'text-red-400';
}

function statusDotClass(status: string): string {
  switch (status) {
    case 'optimal': return 'bg-emerald-500';
    case 'warning': return 'bg-amber-500';
    case 'critical': return 'bg-red-500';
    default: return 'bg-zinc-500';
  }
}

function phaseStatusIcon(status: string): ReactNode {
  switch (status) {
    case 'complete': return <CheckCircle2 className="w-3 h-3 text-emerald-400" />;
    case 'in_progress': return <Activity className="w-3 h-3 text-amber-400" />;
    default: return <Clock className="w-3 h-3 text-zinc-500" />;
  }
}

function formatPercent(value: number): string {
  return (value * 100).toFixed(1) + '%';
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

// ===========================================================================
// Main Component
// ===========================================================================

function ScientificDashboardView() {
  const [expandedGroup, setExpandedGroup] = useState<'A' | 'B' | 'C' | null>('A');

  const data = useMemo(() => getDashboardData(), []);

  const { kpis, benchmarkBreakdown, corpusDistribution, derivedMetrics, moduleRadar,
    evolutionSummary, driftAlerts, registry, phaseProgress, qualityGate,
    recommendations, f1Timeline, regressions } = data;

  // Group derived metrics
  const groups = useMemo(() => {
    const map: Record<string, typeof derivedMetrics> = { A: [], B: [], C: [] };
    for (const m of derivedMetrics) {
      if (map[m.group]) map[m.group].push(m);
    }
    return map;
  }, [derivedMetrics]);

  const groupLabels: Record<string, string> = {
    A: 'A — Indicateurs Composites',
    B: 'B — Métriques Ratio',
    C: 'C — Signatures Statistiques',
  };

  const trendIcons: Record<string, ReactNode> = {
    improving: <TrendingUp className="w-3 h-3 text-emerald-400" />,
    stable: <Minus className="w-3 h-3 text-zinc-400" />,
    degrading: <TrendingDown className="w-3 h-3 text-red-400" />,
    insufficient: <Minus className="w-3 h-3 text-zinc-600" />,
  };

  return (
    <div className="space-y-4">
      {/* ================================================================ */}
      {/* Section 1: Header + Quality Gate Banner                          */}
      {/* ================================================================ */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Tableau de Bord Scientifique</h2>
          <p className="text-[10px] text-muted-foreground font-mono">
            {formatDate(data.timestamp)} · v{data.version}
          </p>
        </div>
        <div className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
          qualityGate.passed
            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
            : 'border-red-500/30 bg-red-500/10 text-red-400'
        }`}>
          {qualityGate.passed ? (
            <ShieldCheck className="w-4 h-4" />
          ) : (
            <ShieldAlert className="w-4 h-4" />
          )}
          <span className="font-medium">
            Barrière de qualité : {qualityGate.passed ? 'PASSÉE' : 'ÉCHOUÉE'}
          </span>
          <span className="font-mono text-[10px] opacity-80">
            F1 {formatPercent(qualityGate.actualF1)} / seuil {formatPercent(qualityGate.f1Threshold)}
          </span>
        </div>
      </div>

      {/* ================================================================ */}
      {/* Section 2: KPI Cards                                             */}
      {/* ================================================================ */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {/* F1 Score */}
        <div className="rounded-lg border border-border bg-card/50 p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
            <Target className="w-3 h-3" />
            <span>Score F1</span>
          </div>
          <div className={`font-mono text-xl font-bold ${f1Color(kpis.f1Score)}`}>
            {formatPercent(kpis.f1Score)}
          </div>
        </div>
        {/* Précision */}
        <div className="rounded-lg border border-border bg-card/50 p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
            <Shield className="w-3 h-3" />
            <span>Précision</span>
          </div>
          <div className="font-mono text-xl font-bold text-foreground">
            {formatPercent(kpis.precision)}
          </div>
        </div>
        {/* Rappel */}
        <div className="rounded-lg border border-border bg-card/50 p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
            <Activity className="w-3 h-3" />
            <span>Rappel</span>
          </div>
          <div className="font-mono text-xl font-bold text-foreground">
            {formatPercent(kpis.recall)}
          </div>
        </div>
        {/* Accuracy */}
        <div className="rounded-lg border border-border bg-card/50 p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
            <BarChart3 className="w-3 h-3" />
            <span>Accuracy</span>
          </div>
          <div className="font-mono text-xl font-bold text-foreground">
            {formatPercent(kpis.accuracy)}
          </div>
        </div>
        {/* FPR */}
        <div className="rounded-lg border border-border bg-card/50 p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
            <AlertTriangle className="w-3 h-3" />
            <span>Taux Faux Positifs</span>
          </div>
          <div className={`font-mono text-xl font-bold ${severityColor(kpis.falsePositiveRate)}`}>
            {formatPercent(kpis.falsePositiveRate)}
          </div>
        </div>
        {/* FNR */}
        <div className="rounded-lg border border-border bg-card/50 p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
            <AlertTriangle className="w-3 h-3" />
            <span>Taux Faux Négatifs</span>
          </div>
          <div className={`font-mono text-xl font-bold ${severityColor(kpis.falseNegativeRate)}`}>
            {formatPercent(kpis.falseNegativeRate)}
          </div>
        </div>
        {/* Taux Indéterminé */}
        <div className="rounded-lg border border-border bg-card/50 p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
            <Minus className="w-3 h-3" />
            <span>Taux Indéterminé</span>
          </div>
          <div className={`font-mono text-xl font-bold ${severityColor(kpis.indeterminateRate)}`}>
            {formatPercent(kpis.indeterminateRate)}
          </div>
        </div>
        {/* Échantillons */}
        <div className="rounded-lg border border-border bg-card/50 p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
            <Database className="w-3 h-3" />
            <span>Échantillons</span>
          </div>
          <div className="font-mono text-xl font-bold text-foreground">
            {kpis.totalSamples.toLocaleString('fr-FR')}
          </div>
        </div>
      </div>

      {/* ================================================================ */}
      {/* Section 3: Benchmark Performance Bar Chart                       */}
      {/* ================================================================ */}
      <div className="rounded-lg border border-border bg-card/50 overflow-hidden">
        <div className="text-xs font-medium px-3 py-2 border-b border-border bg-secondary/30 flex items-center gap-2">
          <BarChart3 className="w-3.5 h-3.5 text-muted-foreground" />
          Performance par Benchmark
        </div>
        <div className="p-3">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={benchmarkBreakdown} barGap={2} barCategoryGap="20%">
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                axisLine={{ stroke: 'hsl(var(--border))' }}
                tickLine={false}
              />
              <YAxis
                domain={[0, 1]}
                tickFormatter={(v: number) => `${(v * 100).toFixed(0)}%`}
                tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                axisLine={{ stroke: 'hsl(var(--border))' }}
                tickLine={false}
                width={45}
              />
              <Tooltip content={BenchmarkTooltip} />
              <Bar dataKey="precision" name="Précision" fill={COLOR_PRECISION} radius={[2, 2, 0, 0]} />
              <Bar dataKey="recall" name="Rappel" fill={COLOR_RECALL} radius={[2, 2, 0, 0]} />
              <Bar dataKey="f1" name="Score F1" fill={COLOR_F1} radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
          {/* Status dots below chart */}
          <div className="flex flex-wrap gap-3 mt-2 px-1">
            {benchmarkBreakdown.map((b) => (
              <div key={b.id} className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                {b.passed ? (
                  <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                ) : (
                  <XCircle className="w-3 h-3 text-red-400" />
                )}
                <span>{b.name}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ================================================================ */}
      {/* Section 4: Module Radar Chart                                    */}
      {/* ================================================================ */}
      <div className="rounded-lg border border-border bg-card/50 overflow-hidden">
        <div className="text-xs font-medium px-3 py-2 border-b border-border bg-secondary/30 flex items-center gap-2">
          <Brain className="w-3.5 h-3.5 text-muted-foreground" />
          Radar des Modules d'Analyse
        </div>
        <div className="p-3">
          <ResponsiveContainer width="100%" height={350}>
            <RadarChart cx="50%" cy="50%" outerRadius="70%" data={moduleRadar}>
              <PolarGrid stroke="hsl(var(--border))" />
              <PolarAngleAxis
                dataKey="module"
                tick={{ fontSize: 9, fill: 'hsl(var(--muted-foreground))' }}
              />
              <PolarRadiusAxis
                angle={90}
                domain={[0, 100]}
                tick={{ fontSize: 8, fill: 'hsl(var(--muted-foreground))' }}
                tickCount={5}
              />
              <Radar
                name="Score"
                dataKey="score"
                stroke="#6B4FBB"
                fill="#6B4FBB"
                fillOpacity={0.3}
                dot={false}
              />
            </RadarChart>
          </ResponsiveContainer>
          {/* Category legend */}
          <div className="flex flex-wrap items-center justify-center gap-4 mt-1 text-[10px] text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-[#6B4FBB]" />
              <span>IA (signal)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-[#C17F4A]" />
              <span>Humain (signal)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-[#64748B]" />
              <span>Structurel</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-[#71717A]" />
              <span>Observationnel</span>
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================ */}
      {/* Section 5: Corpus Distribution Stacked Bars                      */}
      {/* ================================================================ */}
      <div className="rounded-lg border border-border bg-card/50 overflow-hidden">
        <div className="text-xs font-medium px-3 py-2 border-b border-border bg-secondary/30 flex items-center gap-2">
          <Layers className="w-3.5 h-3.5 text-muted-foreground" />
          Distribution Corpus
        </div>
        <div className="p-3">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={corpusDistribution} layout="vertical" barCategoryGap="20%">
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
              <XAxis
                type="number"
                tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                axisLine={{ stroke: 'hsl(var(--border))' }}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="name"
                tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                axisLine={{ stroke: 'hsl(var(--border))' }}
                tickLine={false}
                width={110}
              />
              <Bar dataKey="ai" name="IA" stackId="stack" fill={COLOR_AI} />
              <Bar dataKey="human" name="Humain" stackId="stack" fill={COLOR_HUMAN} />
              <Bar dataKey="indeterminate" name="Indéterminé" stackId="stack" fill={COLOR_INDETERMINATE} />
            </BarChart>
          </ResponsiveContainer>
          {/* Mini legend */}
          <div className="flex items-center justify-center gap-4 mt-1 text-[10px] text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-[#EF4444]" />
              <span>IA</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-[#22C55E]" />
              <span>Humain</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-[#71717A]" />
              <span>Indéterminé</span>
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================ */}
      {/* Section 6: Derived Metrics Health Grid                           */}
      {/* ================================================================ */}
      <div className="rounded-lg border border-border bg-card/50 overflow-hidden">
        <div className="text-xs font-medium px-3 py-2 border-b border-border bg-secondary/30 flex items-center gap-2">
          <Activity className="w-3.5 h-3.5 text-muted-foreground" />
          Santé des Métriques Dérivées
        </div>
        <div className="p-3 space-y-3">
          {(['A', 'B', 'C'] as const).map((group) => {
            const metrics = groups[group] ?? [];
            const isExpanded = expandedGroup === group;
            return (
              <div key={group} className="rounded-md border border-border overflow-hidden">
                {/* Group header */}
                <button
                  type="button"
                  className="w-full flex items-center justify-between px-3 py-2 bg-secondary/20 hover:bg-secondary/40 transition-colors text-xs font-medium text-foreground"
                  onClick={() => setExpandedGroup(isExpanded ? null : group)}
                >
                  <span>{groupLabels[group]}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-muted-foreground font-mono">{metrics.length} métriques</span>
                    {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  </div>
                </button>
                {/* Metrics grid */}
                {isExpanded && (
                  <div className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {metrics.map((m) => (
                      <div key={m.id} className="rounded-md border border-border bg-card/50 p-2 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] text-muted-foreground truncate">{m.label}</span>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-xs font-bold text-foreground">{m.value.toFixed(1)}</span>
                            <div className={`w-2 h-2 rounded-full ${statusDotClass(m.healthStatus)}`} />
                          </div>
                        </div>
                        <p className="text-[10px] text-muted-foreground leading-relaxed">{m.healthDetail}</p>
                      </div>
                    ))}
                  </div>
                )}
                {/* Collapsed: compact grid */}
                {!isExpanded && (
                  <div className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {metrics.map((m) => (
                      <div key={m.id} className="flex items-center justify-between py-1 px-1">
                        <span className="text-[10px] text-muted-foreground truncate">{m.label}</span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs font-bold text-foreground">{m.value.toFixed(1)}</span>
                          <div className={`w-1.5 h-1.5 rounded-full ${statusDotClass(m.healthStatus)}`} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ================================================================ */}
      {/* Section 7: Evolution + Registry (2 columns)                      */}
      {/* ================================================================ */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Left: Evolution des Connaissances */}
        <div className="rounded-lg border border-border bg-card/50 overflow-hidden">
          <div className="text-xs font-medium px-3 py-2 border-b border-border bg-secondary/30 flex items-center gap-2">
            <GitCompareArrows className="w-3.5 h-3.5 text-muted-foreground" />
            Évolution des Connaissances
          </div>
          <div className="p-3 space-y-3">
            {/* Trend counts */}
            <div className="grid grid-cols-2 gap-2">
              {([
                { key: 'improving', label: 'En amélioration', count: evolutionSummary.trends.improving },
                { key: 'stable', label: 'Stable', count: evolutionSummary.trends.stable },
                { key: 'degrading', label: 'En dégradation', count: evolutionSummary.trends.degrading },
                { key: 'insufficient', label: 'Insuffisant', count: evolutionSummary.trends.insufficient },
              ] as const).map(({ key, label, count }) => (
                <div key={key} className="flex items-center gap-2 rounded-md border border-border bg-card/50 px-2 py-1.5">
                  {trendIcons[key]}
                  <div>
                    <div className="font-mono text-xs font-bold text-foreground">{count}</div>
                    <div className="text-[10px] text-muted-foreground">{label}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Recent changes */}
            {evolutionSummary.recentChanges.length > 0 && (
              <div>
                <div className="text-[10px] font-medium text-muted-foreground mb-1.5">Changements récents</div>
                <div className="max-h-32 overflow-y-auto space-y-1">
                  {evolutionSummary.recentChanges.map((change, i) => (
                    <div key={i} className="flex items-center justify-between text-[10px] py-0.5">
                      <span className="text-muted-foreground truncate mr-2">{change.metricId}</span>
                      <span className="font-mono whitespace-nowrap">
                        <span className="text-zinc-500">{change.from.toFixed(2)}</span>
                        <span className="text-muted-foreground mx-0.5">→</span>
                        <span className="text-foreground">{change.to.toFixed(2)}</span>
                        <span className="text-muted-foreground ml-1 text-[9px]">v{change.version}</span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Drift alerts */}
            {driftAlerts.length > 0 && (
              <div>
                <div className="text-[10px] font-medium text-muted-foreground mb-1.5 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3 text-amber-400" />
                  Alertes de dérive ({driftAlerts.length})
                </div>
                <div className="space-y-1">
                  {driftAlerts.map((alert, i) => (
                    <div key={i} className="flex items-center justify-between text-[10px] rounded-md border border-amber-500/20 bg-amber-500/5 px-2 py-1">
                      <span className="text-muted-foreground">{alert.metricId}</span>
                      <span className="font-mono text-amber-400">{(alert.drift * 100).toFixed(1)}% {alert.direction}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Registre Scientifique */}
        <div className="rounded-lg border border-border bg-card/50 overflow-hidden">
          <div className="text-xs font-medium px-3 py-2 border-b border-border bg-secondary/30 flex items-center gap-2">
            <Database className="w-3.5 h-3.5 text-muted-foreground" />
            Registre Scientifique
          </div>
          <div className="p-3 space-y-3">
            {/* Stats grid */}
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-md border border-border bg-card/50 p-2 space-y-0.5">
                <div className="text-[10px] text-muted-foreground">Métriques</div>
                <div className="font-mono text-xs font-bold text-foreground">{registry.totalMetrics}</div>
              </div>
              <div className="rounded-md border border-border bg-card/50 p-2 space-y-0.5">
                <div className="text-[10px] text-muted-foreground">Versions</div>
                <div className="font-mono text-xs font-bold text-foreground">{registry.totalVersions}</div>
              </div>
              <div className="rounded-md border border-border bg-card/50 p-2 space-y-0.5">
                <div className="text-[10px] text-muted-foreground">Versions/métrique</div>
                <div className="font-mono text-xs font-bold text-foreground">{registry.averageVersionsPerMetric.toFixed(1)}</div>
              </div>
              <div className="rounded-md border border-border bg-card/50 p-2 space-y-0.5">
                <div className="text-[10px] text-muted-foreground">Dernière version</div>
                <div className="font-mono text-xs font-bold text-foreground">{registry.latestVersion}</div>
              </div>
              <div className="rounded-md border border-border bg-card/50 p-2 space-y-0.5">
                <div className="text-[10px] text-muted-foreground">Couverture</div>
                <div className="font-mono text-xs font-bold text-foreground">{formatPercent(registry.coverage)}</div>
              </div>
              <div className="rounded-md border border-border bg-card/50 p-2 space-y-0.5">
                <div className="text-[10px] text-muted-foreground">Anomalies</div>
                <div className="font-mono text-xs font-bold text-foreground">{registry.anomalyCount}</div>
              </div>
            </div>

            {/* Anomalies list */}
            {registry.anomalies.length > 0 && (
              <div>
                <div className="text-[10px] font-medium text-muted-foreground mb-1.5">Détail des anomalies</div>
                <div className="max-h-24 overflow-y-auto space-y-1">
                  {registry.anomalies.slice(0, 5).map((a, i) => (
                    <div key={i} className="text-[10px] text-muted-foreground flex items-start gap-1">
                      <div className={`w-1.5 h-1.5 rounded-full mt-0.5 shrink-0 ${
                        a.severity === 'high' ? 'bg-red-500' : a.severity === 'medium' ? 'bg-amber-500' : 'bg-zinc-500'
                      }`} />
                      <span className="truncate">{a.message}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Phase progress */}
            <div>
              <div className="text-[10px] font-medium text-muted-foreground mb-1.5">Progression des phases</div>
              <div className="space-y-1.5">
                {phaseProgress.map((phase) => (
                  <div key={phase.phase} className="space-y-0.5">
                    <div className="flex items-center justify-between text-[10px]">
                      <div className="flex items-center gap-1.5">
                        {phaseStatusIcon(phase.status)}
                        <span className="text-muted-foreground">{phase.label}</span>
                      </div>
                      <span className="font-mono text-muted-foreground">{phase.progress}%</span>
                    </div>
                    <div className="h-1 rounded-full bg-secondary/50 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${phase.progress}%`,
                          backgroundColor: phase.status === 'complete' ? '#22C55E' : phase.status === 'in_progress' ? '#F59E0B' : '#71717A',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ================================================================ */}
      {/* Section 8: Recommendations                                       */}
      {/* ================================================================ */}
      {recommendations.length > 0 && (
        <div className="rounded-lg border border-border bg-card/50 overflow-hidden">
          <div className="text-xs font-medium px-3 py-2 border-b border-border bg-secondary/30 flex items-center gap-2">
            <Zap className="w-3.5 h-3.5 text-muted-foreground" />
            Recommandations
          </div>
          <div className="p-3">
            <ul className="space-y-1.5">
              {recommendations.map((rec, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
                  <div className="w-1.5 h-1.5 rounded-full bg-[#6B4FBB] mt-1.5 shrink-0" />
                  <span>{rec}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

export default ScientificDashboardView;