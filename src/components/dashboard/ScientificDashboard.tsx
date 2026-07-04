/**
 * ScientificDashboard — Observatory Phase 4
 *
 * Tableau de bord scientifique pour le centre d'innovation UnRobot.
 * Affiche les métriques de benchmark agrégées (F1, précision, rappel, taux indéterminé)
 * avec des vues par LLM, par domaine et une timeline.
 * Toutes les données proviennent du store Zustand (useDashboardStore).
 */

import React, { useMemo, useState } from "react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import {
  Activity,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  BarChart3,
  Brain,
  Clock,
  Layers,
} from "lucide-react";
import { useDashboardStore, type DashboardTab } from "@/lib/observatory/dashboardStore";
import { DashboardKPICard } from "./DashboardKPICard";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const SUB_TABS: { id: DashboardTab; label: string; icon: React.ReactNode }[] = [
  { id: "overview", label: "Vue d'ensemble", icon: <Activity className="w-3.5 h-3.5" /> },
  { id: "llm", label: "Par LLM", icon: <Brain className="w-3.5 h-3.5" /> },
  { id: "domains", label: "Par Domaine", icon: <Layers className="w-3.5 h-3.5" /> },
  { id: "timeline", label: "Timeline", icon: <Clock className="w-3.5 h-3.5" /> },
];

/** Mapping des noms de métriques du store vers les clés de deltas */
const DELTA_KEY_MAP: Record<string, string> = {
  "F1 Score": "F1 global",
  "Précision": "Précision globale",
  "Rappel": "Rappel global",
  "Taux Indéterminé": "Taux indéterminé",
};

/** Noms de métriques en français pour les régressions */
const REGRESSION_METRIC_LABELS: Record<string, string> = {
  f1Score: "F1 Score",
  precision: "Précision",
  recall: "Rappel",
  accuracy: "Exactitude",
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Retourne la classe Tailwind pour un score F1 */
function f1ColorClass(value: number): string {
  if (value >= 0.85) return "text-green-400";
  if (value >= 0.70) return "text-amber-400";
  return "text-red-400";
}

/** Retourne la couleur hex pour les barres de chart */
function f1BarColor(value: number): string {
  if (value >= 0.85) return "#4ade80"; // green-400
  if (value >= 0.70) return "#fbbf24"; // amber-400
  return "#f87171"; // red-400
}

/** Formate un pourcentage */
function pct(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

/** Formate une date ISO en locale française */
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

// ---------------------------------------------------------------------------
// Tooltip personnalisé (dark mode compatible)
// ---------------------------------------------------------------------------

interface ChartTooltipProps {
  active?: boolean;
  payload?: Array<{ value: number; name: string; dataKey?: string }>;
  label?: string;
}

function ChartTooltip({ active, payload, label }: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-border bg-popover px-2.5 py-1.5 text-xs shadow-md">
      {label && <p className="text-muted-foreground mb-0.5">{label}</p>}
      {payload.map((p, i) => (
        <p key={i} className="text-foreground font-medium">
          {p.name ?? p.dataKey ?? ""} : {pct(p.value)}
        </p>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

/** Onglet Vue d'ensemble */
function OverviewTab() {
  const { snapshot, deltas } = useDashboardStore();
  const { overall, topRegressions } = snapshot;

  // Trouver les deltas correspondants
  const findDelta = (metricLabel: string): number | undefined => {
    const key = DELTA_KEY_MAP[metricLabel];
    if (!key) return undefined;
    const d = deltas.find((d) => d.metric === key);
    return d?.delta;
  };

  const kpis = [
    { label: "F1 Score", value: overall.f1Score, icon: <BarChart3 className="w-3.5 h-3.5" />, delta: findDelta("F1 Score"), invertDelta: false },
    { label: "Précision", value: overall.precision, icon: <TrendingUp className="w-3.5 h-3.5" />, delta: findDelta("Précision"), invertDelta: false },
    { label: "Rappel", value: overall.recall, icon: <TrendingDown className="w-3.5 h-3.5" />, delta: findDelta("Rappel"), invertDelta: false },
    { label: "Taux Indéterminé", value: overall.indeterminateRate, icon: <AlertTriangle className="w-3.5 h-3.5" />, delta: findDelta("Taux Indéterminé"), invertDelta: true },
  ];

  return (
    <div className="space-y-4">
      {/* Grille KPI */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {kpis.map((kpi) => (
          <DashboardKPICard
            key={kpi.label}
            label={kpi.label}
            value={kpi.value}
            icon={kpi.icon}
            delta={kpi.delta}
            format="percent"
            invertDeltaColor={kpi.invertDelta}
          />
        ))}
      </div>

      {/* Régressions */}
      <div>
        <h3 className="text-sm font-medium text-foreground mb-2">Régressions détectées</h3>
        {topRegressions.length === 0 ? (
          <div className="p-3 rounded-lg border border-green-500/30 bg-green-500/5 text-green-400 text-sm">
            Aucune régression détectée
          </div>
        ) : (
          <div className="space-y-2">
            {topRegressions.map((reg, i) => (
              <div
                key={i}
                className="p-3 rounded-lg border border-red-500/30 bg-red-500/5 flex items-center justify-between text-sm"
              >
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                  <span className="text-foreground font-medium">
                    {REGRESSION_METRIC_LABELS[reg.metric] ?? reg.metric}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span className="text-red-400 font-medium">
                    {reg.delta > 0 ? "+" : ""}
                    {reg.delta.toFixed(2)}%
                  </span>
                  <span className="text-muted-foreground">
                    {reg.versions[0]} → {reg.versions[1]}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** Onglet Par LLM */
function LLMTab() {
  const { snapshot } = useDashboardStore();
  const { byLLM } = snapshot;
  const entries = Object.entries(byLLM);

  if (entries.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground text-sm">
        <Brain className="w-8 h-8 mx-auto mb-2 opacity-30" />
        Aucune donnée par LLM
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border">
            <th className="text-left text-muted-foreground p-2 font-medium">LLM</th>
            <th className="text-right text-muted-foreground p-2 font-medium">F1 Score</th>
            <th className="text-right text-muted-foreground p-2 font-medium">Précision</th>
            <th className="text-right text-muted-foreground p-2 font-medium">Rappel</th>
            <th className="text-right text-muted-foreground p-2 font-medium">Échantillons</th>
          </tr>
        </thead>
        <tbody>
          {entries.map(([name, m]) => (
            <tr key={name} className="border-b border-border/50 last:border-0">
              <td className="p-2 text-foreground font-medium">{name}</td>
              <td className={`p-2 text-right font-medium ${f1ColorClass(m.f1)}`}>
                {pct(m.f1)}
              </td>
              <td className="p-2 text-right text-foreground">{pct(m.precision)}</td>
              <td className="p-2 text-right text-foreground">{pct(m.recall)}</td>
              <td className="p-2 text-right text-muted-foreground">{m.samples}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Onglet Par Domaine */
function DomainsTab() {
  const { snapshot } = useDashboardStore();
  const { byDomain } = snapshot;
  const entries = Object.entries(byDomain);

  // Données pour le graphique
  const chartData = useMemo(
    () =>
      entries.map(([domain, m]) => ({
        name: domain,
        f1: Math.round(m.f1 * 1000) / 1000,
        precision: Math.round(m.precision * 1000) / 1000,
        recall: Math.round(m.recall * 1000) / 1000,
      })),
    [entries],
  );

  if (entries.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground text-sm">
        <Layers className="w-8 h-8 mx-auto mb-2 opacity-30" />
        Aucune donnée par domaine
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Graphique en barres */}
      <div className="rounded-lg border border-border bg-card/50 p-3">
        <h3 className="text-sm font-medium text-foreground mb-3">F1 Score par domaine</h3>
        <ResponsiveContainer width="100%" height={250}>
          <BarChart data={chartData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
            <XAxis
              dataKey="name"
              tick={{ fontSize: 11, fill: "var(--color-muted-foreground, #888)" }}
              axisLine={{ stroke: "var(--color-border, #333)" }}
              tickLine={false}
            />
            <YAxis
              domain={[0, 1]}
              tick={{ fontSize: 11, fill: "var(--color-muted-foreground, #888)" }}
              axisLine={{ stroke: "var(--color-border, #333)" }}
              tickLine={false}
              tickFormatter={(v: number) => `${(v * 100).toFixed(0)}%`}
            />
            <Tooltip content={<ChartTooltip />} />
            <Bar dataKey="f1" name="F1 Score" radius={[4, 4, 0, 0]} maxBarSize={48}>
              {chartData.map((entry, index) => (
                <Cell key={index} fill={f1BarColor(entry.f1)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Tableau récapitulatif */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left text-muted-foreground p-2 font-medium">Domaine</th>
              <th className="text-right text-muted-foreground p-2 font-medium">F1 Score</th>
              <th className="text-right text-muted-foreground p-2 font-medium">Précision</th>
              <th className="text-right text-muted-foreground p-2 font-medium">Rappel</th>
            </tr>
          </thead>
          <tbody>
            {entries.map(([domain, m]) => (
              <tr key={domain} className="border-b border-border/50 last:border-0">
                <td className="p-2 text-foreground font-medium">{domain}</td>
                <td className={`p-2 text-right font-medium ${f1ColorClass(m.f1)}`}>
                  {pct(m.f1)}
                </td>
                <td className="p-2 text-right text-foreground">{pct(m.precision)}</td>
                <td className="p-2 text-right text-foreground">{pct(m.recall)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Onglet Timeline */
function TimelineTab() {
  const { snapshot } = useDashboardStore();
  const { metricsTimeline } = snapshot;

  // Données pour le graphique (avant le retour anticipé pour respecter les règles de hooks)
  const chartData = useMemo(
    () =>
      metricsTimeline.map((p) => ({
        name: p.version,
        f1: Math.round(p.f1 * 1000) / 1000,
        timestamp: p.timestamp,
      })),
    [metricsTimeline],
  );

  if (metricsTimeline.length < 2) {
    return (
      <div className="text-center py-12 text-muted-foreground text-sm">
        <Clock className="w-8 h-8 mx-auto mb-2 opacity-30" />
        Timeline disponible à partir de 2 benchmarks
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Graphique linéaire */}
      <div className="rounded-lg border border-border bg-card/50 p-3">
        <h3 className="text-sm font-medium text-foreground mb-3">Évolution du F1 Score</h3>
        <ResponsiveContainer width="100%" height={250}>
          <LineChart data={chartData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
            <XAxis
              dataKey="name"
              tick={{ fontSize: 11, fill: "var(--color-muted-foreground, #888)" }}
              axisLine={{ stroke: "var(--color-border, #333)" }}
              tickLine={false}
            />
            <YAxis
              domain={[0, 1]}
              tick={{ fontSize: 11, fill: "var(--color-muted-foreground, #888)" }}
              axisLine={{ stroke: "var(--color-border, #333)" }}
              tickLine={false}
              tickFormatter={(v: number) => `${(v * 100).toFixed(0)}%`}
            />
            <Tooltip content={<ChartTooltip />} />
            <Line
              type="monotone"
              dataKey="f1"
              name="F1 Score"
              stroke="#f59e0b"
              strokeWidth={2}
              dot={{ r: 4, fill: "#f59e0b", strokeWidth: 0 }}
              activeDot={{ r: 5, fill: "#f59e0b", stroke: "var(--color-background, #fff)", strokeWidth: 2 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Mini tableau version → F1 → date */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left text-muted-foreground p-2 font-medium">Version</th>
              <th className="text-right text-muted-foreground p-2 font-medium">F1 Score</th>
              <th className="text-right text-muted-foreground p-2 font-medium">Date</th>
            </tr>
          </thead>
          <tbody>
            {metricsTimeline.map((p) => (
              <tr key={p.version + p.timestamp} className="border-b border-border/50 last:border-0">
                <td className="p-2 text-foreground font-medium font-mono text-xs">{p.version}</td>
                <td className={`p-2 text-right font-medium ${f1ColorClass(p.f1)}`}>
                  {pct(p.f1)}
                </td>
                <td className="p-2 text-right text-muted-foreground text-xs">{formatDate(p.timestamp)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

function ScientificDashboard() {
  const { initialized, activeTab, setActiveTab } = useDashboardStore();

  // État local pour le sous-onglet actif (synchronisé avec le store)
  const [localTab, setLocalTab] = useState<DashboardTab>(activeTab);

  const handleTabChange = (tab: DashboardTab) => {
    setLocalTab(tab);
    setActiveTab(tab);
  };

  // Synchroniser si le store change
  React.useEffect(() => {
    setLocalTab(activeTab);
  }, [activeTab]);

  // État vide
  if (!initialized) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        <Activity className="w-8 h-8 mx-auto mb-2 opacity-30" />
        <p className="text-sm">Aucune donnée de benchmark disponible</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Sous-onglets */}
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

      {/* Contenu */}
      {localTab === "overview" && <OverviewTab />}
      {localTab === "llm" && <LLMTab />}
      {localTab === "domains" && <DomainsTab />}
      {localTab === "timeline" && <TimelineTab />}
    </div>
  );
}

export default ScientificDashboard;