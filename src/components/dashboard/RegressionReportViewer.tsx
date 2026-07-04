/**
 * RegressionReportViewer — Observatory Phase 6
 *
 * Visualise les rapports de régression automatiques générés par
 * `generateAutoRegressionReport()`. Deux vues :
 *
 *  - Liste  : filtrable par statut (pass/warning/fail), triée par date
 *  - Détail : sections du rapport sélectionné (métriques, LLM, régressions,
 *             timeline, recommandations)
 */

import React, { useMemo, useState } from "react";
import {
  FileText,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Filter,
  ChevronRight,
  ArrowLeft,
  Clock,
  BarChart3,
  Brain,
  TrendingUp,
  ShieldAlert,
  ClipboardList,
} from "lucide-react";
import {
  useRegressionReportStore,
  type ReportFilter,
} from "@/lib/observatory/regressionReportStore";
import type { AutoRegressionReport } from "@/lib/observatory/autoRegressionReport";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const STATUS_CONFIG: Record<
  string,
  { label: string; icon: React.ReactNode; className: string; border: string; bg: string }
> = {
  pass: {
    label: "Pass",
    icon: <CheckCircle2 className="w-3.5 h-3.5" />,
    className: "text-green-400",
    border: "border-green-500/30",
    bg: "bg-green-500/5",
  },
  warning: {
    label: "Warning",
    icon: <AlertTriangle className="w-3.5 h-3.5" />,
    className: "text-amber-400",
    border: "border-amber-500/30",
    bg: "bg-amber-500/5",
  },
  fail: {
    label: "Fail",
    icon: <XCircle className="w-3.5 h-3.5" />,
    className: "text-red-400",
    border: "border-red-500/30",
    bg: "bg-red-500/5",
  },
};

const FILTERS: { id: ReportFilter; label: string }[] = [
  { id: "all", label: "Tous" },
  { id: "pass", label: "Pass" },
  { id: "warning", label: "Warning" },
  { id: "fail", label: "Fail" },
];

// Icônes par section de rapport
const SECTION_ICONS: Record<string, React.ReactNode> = {
  "Métriques globales": <BarChart3 className="w-3.5 h-3.5 text-amber-400" />,
  "Analyse par source LLM": <Brain className="w-3.5 h-3.5 text-blue-400" />,
  "Regressions détectées": <ShieldAlert className="w-3.5 h-3.5 text-red-400" />,
  "Évolution temporelle": <TrendingUp className="w-3.5 h-3.5 text-green-400" />,
  "Recommandations": <ClipboardList className="w-3.5 h-3.5 text-violet-400" />,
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

function formatDeltaPP(value: number): string {
  const sign = value >= 0 ? "+" : "";
  return `${sign}${(value * 100).toFixed(2)}pp`;
}

// ---------------------------------------------------------------------------
// Sub-component: Report List
// ---------------------------------------------------------------------------

function ReportList() {
  const { reports, filter, setFilter, selectReport } = useRegressionReportStore();

  // Filter
  const filtered = useMemo(
    () => (filter === "all" ? reports : reports.filter((r) => r.status === filter)),
    [reports, filter],
  );

  // Count badges
  const counts = useMemo(() => {
    const c = { all: reports.length, pass: 0, warning: 0, fail: 0 };
    for (const r of reports) c[r.status]++;
    return c;
  }, [reports]);

  if (reports.length === 0) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        <FileText className="w-8 h-8 mx-auto mb-2 opacity-30" />
        <p className="text-sm">Aucun rapport de régression disponible</p>
        <p className="text-xs mt-1 text-muted-foreground/70">
          Les rapports sont générés automatiquement lors des benchmarks continus
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Filter bar */}
      <div className="flex items-center gap-2 overflow-x-auto">
        <Filter className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
        {FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={`px-2.5 py-1 text-xs font-medium rounded-full border transition-colors whitespace-nowrap ${
              filter === f.id
                ? "border-[var(--color-signal)] text-[var(--color-signal)] bg-[var(--color-signal)]/10"
                : "border-border text-muted-foreground hover:text-foreground hover:border-foreground/30"
            }`}
          >
            {f.label}
            <span className="ml-1 text-[10px] opacity-70">
              {counts[f.id]}
            </span>
          </button>
        ))}
      </div>

      {/* Report cards */}
      <div className="space-y-2">
        {filtered.map((report) => {
          const cfg = STATUS_CONFIG[report.status];
          return (
            <button
              key={report.id}
              onClick={() => selectReport(report.id)}
              className="w-full text-left p-3 rounded-lg border border-border bg-card/50 hover:bg-card/80 transition-colors flex items-center gap-3 group"
            >
              {/* Status icon */}
              <div
                className={`shrink-0 w-8 h-8 rounded-lg border ${cfg.border} ${cfg.bg} flex items-center justify-center ${cfg.className}`}
              >
                {cfg.icon}
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-medium text-foreground font-mono">
                    v{report.version}
                  </span>
                  {report.previousVersion !== "inconnue" && (
                    <span className="text-[10px] text-muted-foreground">
                      depuis v{report.previousVersion}
                    </span>
                  )}
                  {report.metadata.regressionCount > 0 && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-500/10 text-red-400">
                      {report.metadata.regressionCount} régression(s)
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                  {report.executiveSummary}
                </p>
              </div>

              {/* Right side */}
              <div className="flex items-center gap-2 shrink-0">
                <div className="text-right">
                  <div className="text-[10px] text-muted-foreground">
                    <Clock className="w-3 h-3 inline mr-0.5" />
                    {formatDate(report.generatedAt)}
                  </div>
                  {report.metadata.f1Delta !== 0 && (
                    <div
                      className={`text-xs font-medium mt-0.5 ${
                        report.metadata.f1Delta > 0 ? "text-green-400" : "text-red-400"
                      }`}
                    >
                      F1 {formatDeltaPP(report.metadata.f1Delta)}
                    </div>
                  )}
                </div>
                <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/50 group-hover:text-foreground transition-colors" />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-component: Report Detail
// ---------------------------------------------------------------------------

function ReportDetail({ report }: { report: AutoRegressionReport }) {
  const { selectReport } = useRegressionReportStore();
  const cfg = STATUS_CONFIG[report.status];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => selectReport(null)}
          className="p-1 rounded hover:bg-secondary transition-colors text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-medium text-foreground font-mono">
              Rapport v{report.version}
            </span>
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded border ${cfg.border} ${cfg.bg} ${cfg.className} font-medium`}
            >
              {cfg.label}
            </span>
            <span className="text-[10px] text-muted-foreground">
              ID: {report.id}
            </span>
          </div>
          <p className="text-[10px] text-muted-foreground mt-0.5">
            <Clock className="w-3 h-3 inline mr-0.5" />
            {formatDate(report.generatedAt)}
            {report.previousVersion !== "inconnue" && (
              <span className="ml-2">
                Comparaison : v{report.previousVersion} → v{report.version}
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Executive Summary */}
      <div
        className={`p-3 rounded-lg border ${cfg.border} ${cfg.bg}`}
      >
        <p className={`text-sm ${cfg.className}`}>{report.executiveSummary}</p>
      </div>

      {/* Metadata badges */}
      <div className="flex flex-wrap gap-2">
        <div className="text-[10px] px-2 py-1 rounded bg-secondary text-muted-foreground">
          F1 Delta : <strong className="text-foreground">{formatDeltaPP(report.metadata.f1Delta)}</strong>
        </div>
        <div className="text-[10px] px-2 py-1 rounded bg-secondary text-muted-foreground">
          Régressions : <strong className="text-foreground">{report.metadata.regressionCount}</strong>
        </div>
        <div className="text-[10px] px-2 py-1 rounded bg-secondary text-muted-foreground">
          Durée : <strong className="text-foreground">{report.metadata.duration}ms</strong>
        </div>
        <div className="text-[10px] px-2 py-1 rounded bg-secondary text-muted-foreground">
          Échantillons : <strong className="text-foreground">{report.metadata.totalSamples}</strong>
        </div>
      </div>

      {/* Sections */}
      {report.sections.map((section, i) => (
        <div
          key={`${section.title}-${i}`}
          className="rounded-lg border border-border bg-card/50 p-3 space-y-2"
        >
          <div className="flex items-center gap-2">
            {SECTION_ICONS[section.title] ?? <FileText className="w-3.5 h-3.5 text-muted-foreground" />}
            <h3 className="text-sm font-medium text-foreground">{section.title}</h3>
          </div>
          <pre className="text-xs text-muted-foreground whitespace-pre-wrap font-mono leading-relaxed">
            {section.content}
          </pre>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

function RegressionReportViewer() {
  const { reports, selectedReportId, hasData } = useRegressionReportStore();

  // Empty state (no reports at all)
  if (!hasData) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        <FileText className="w-8 h-8 mx-auto mb-2 opacity-30" />
        <p className="text-sm">Aucun rapport de régression disponible</p>
        <p className="text-xs mt-1 text-muted-foreground/70">
          Les rapports sont générés automatiquement lors des benchmarks continus
        </p>
      </div>
    );
  }

  // Detail view
  if (selectedReportId) {
    const report = reports.find((r) => r.id === selectedReportId);
    if (report) {
      return <ReportDetail report={report} />;
    }
    // Fallback if report not found (was deleted)
    return <ReportList />;
  }

  // List view
  return <ReportList />;
}

export default RegressionReportViewer;