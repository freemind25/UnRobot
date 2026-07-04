import React, { useMemo, useState, useCallback } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from 'recharts'
import {
  Shield, ShieldAlert, ShieldCheck, FileText, Clock, History, Trash2,
  Download, AlertTriangle, CheckCircle2, XCircle, RefreshCw, ChevronDown, ChevronUp,
  TrendingUp, TrendingDown, Minus, BarChart3,
} from 'lucide-react'
import {
  getRegressionDashboardData, saveRegressionToHistory, clearRegressionHistory,
  type RegressionReportCard, type RegressionDashboardData,
} from '@/lib/observatory/regressionReportStore'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const STATUS_ICON: Record<string, React.ReactNode> = {
  pass: <ShieldCheck className="w-4 h-4 text-success" />,
  warning: <Shield className="w-4 h-4 text-warning" />,
  fail: <ShieldAlert className="w-4 h-4 text-destructive" />,
}

const STATUS_BADGE_CLASS: Record<string, string> = {
  pass: 'text-success',
  warning: 'text-warning',
  fail: 'text-destructive',
}

const STATUS_BORDER_CLASS: Record<string, string> = {
  pass: 'border-l-4 border-l-success',
  warning: 'border-l-4 border-l-warning',
  fail: 'border-l-4 border-l-destructive',
}

function formatF1Delta(delta: number): string {
  const sign = delta >= 0 ? '+' : ''
  return `${sign}${(delta * 100).toFixed(2)}pp`
}

function deltaIcon(delta: number): React.ReactNode {
  if (delta > 0.0005) return <TrendingUp className="w-3 h-3 text-success inline" />
  if (delta < -0.0005) return <TrendingDown className="w-3 h-3 text-destructive inline" />
  return <Minus className="w-3 h-3 text-muted-foreground inline" />
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return iso
  }
}

function downloadJSON(report: RegressionReportCard): void {
  const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `regression-report-${report.generatedAt.replace(/[:.]/g, '-')}.json`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

// ---------------------------------------------------------------------------
// Chart data builder
// ---------------------------------------------------------------------------

interface ChartEntry {
  name: string
  current: number
  previous?: number
}

function buildChartData(report: RegressionReportCard): ChartEntry[] {
  const metricsSection = report.sections.find(s => s.title === 'Métriques globales')
  if (!metricsSection) return []

  // The chart data comes from the raw report's "data" field which we don't have
  // in the simplified RegressionReportCard. Instead, parse from content text.
  const chartData: ChartEntry[] = []
  const metricMap: Record<string, string> = {
    'F1 Score': 'f1Score',
    'Précision': 'precision',
    'Rappel': 'recall',
    'Accuracy': 'accuracy',
  }

  const lines = metricsSection.content.split('\n')
  const currentValues: Record<string, number> = {}
  const previousValues: Record<string, number> = {}
  let inPrevious = false

  for (const line of lines) {
    if (line.includes('Variations par rapport')) {
      inPrevious = true
      continue
    }
    if (line.trim() === '' && inPrevious) continue

    const match = line.match(/^(.+?)\s*:\s*([\d.]+)%$/)
    if (match) {
      const label = match[1].trim()
      const value = parseFloat(match[2]) / 100
      if (inPrevious) {
        previousValues[label] = value
      } else {
        currentValues[label] = value
      }
    }
  }

  for (const [label, key] of Object.entries(metricMap)) {
    const current = currentValues[label]
    if (current !== undefined) {
      chartData.push({
        name: key,
        current,
        previous: previousValues[label],
      })
    }
  }

  return chartData
}

function getBarColor(value: number): string {
  if (value > 0.8) return 'var(--color-success, #22c55e)'
  if (value > 0.6) return 'var(--color-warning, #eab308)'
  return 'var(--color-destructive, #ef4444)'
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

const RegressionReportsView: React.FC = () => {
  const [refreshKey, setRefreshKey] = useState(0)
  const [expandedSections, setExpandedSections] = useState<Set<number>>(new Set())
  const [generating, setGenerating] = useState(false)

  const data = useMemo<RegressionDashboardData>(() => {
    return getRegressionDashboardData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey])

  const report = data.currentReport

  const chartData = useMemo(() => {
    if (!report) return []
    return buildChartData(report)
  }, [report])

  const handleGenerate = useCallback(() => {
    setGenerating(true)
    // Use setTimeout to allow the UI to update with the loading state
    setTimeout(() => {
      const newData = getRegressionDashboardData()
      if (newData.currentReport) {
        saveRegressionToHistory(newData.currentReport)
      }
      setGenerating(false)
      setRefreshKey(k => k + 1)
    }, 50)
  }, [])

  const toggleSection = useCallback((index: number) => {
    setExpandedSections(prev => {
      const next = new Set(prev)
      if (next.has(index)) {
        next.delete(index)
      } else {
        next.add(index)
      }
      return next
    })
  }, [])

  const handleClearHistory = useCallback(() => {
    clearRegressionHistory()
    setRefreshKey(k => k + 1)
  }, [])

  const handleDownload = useCallback(() => {
    if (report) downloadJSON(report)
  }, [report])

  // ---- Section 1: Header ----
  const headerSection = (
    <div className="flex items-center justify-between flex-wrap gap-3">
      <div className="flex items-center gap-3">
        <h2 className="text-sm font-semibold">Rapports de Régression Automatiques</h2>
        {report && STATUS_ICON[report.status]}
      </div>
      <div className="flex items-center gap-2">
        {report && (
          <button
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors px-2 py-1 rounded border border-border"
          >
            <Download className="w-3 h-3" />
            Télécharger JSON
          </button>
        )}
        <button
          onClick={handleGenerate}
          disabled={generating}
          className="inline-flex items-center gap-1.5 text-xs font-medium bg-[var(--color-signal)] text-white px-3 py-1.5 rounded-md hover:opacity-90 transition-opacity disabled:opacity-50"
        >
          <RefreshCw className={`w-3 h-3 ${generating ? 'animate-spin' : ''}`} />
          {generating ? 'Génération…' : 'Générer un rapport'}
        </button>
      </div>
    </div>
  )

  // ---- Section 2: Current Report ----
  const currentReportSection = report && (
    <div className="space-y-4">
      {/* 2a. Executive Summary */}
      <div className={`rounded-lg border border-border bg-card/50 p-4 ${STATUS_BORDER_CLASS[report.status]}`}>
        <div className="flex items-center gap-2 mb-3">
          <FileText className="w-4 h-4 text-muted-foreground" />
          <span className="text-xs font-medium text-muted-foreground">Résumé Exécutif</span>
          <span className={`text-xs font-medium ${STATUS_BADGE_CLASS[report.status]}`}>
            {report.status.toUpperCase()}
          </span>
        </div>
        <p className="text-xs text-foreground/80 leading-relaxed mb-3">
          {report.executiveSummary}
        </p>
        <div className="flex items-center gap-4 text-[11px] font-mono text-muted-foreground">
          <span className="flex items-center gap-1">
            Δ F1: {formatF1Delta(report.metadata.f1Delta)} {deltaIcon(report.metadata.f1Delta)}
          </span>
          <span>{report.metadata.regressionCount} régression(s)</span>
          <span className="flex items-center gap-1">
            <Clock className="w-3 h-3" /> {report.metadata.duration}ms
          </span>
        </div>
      </div>

      {/* 2b. Metrics Delta Bar Chart */}
      {chartData.length > 0 && (
        <div className="rounded-lg border border-border bg-card/50 p-4">
          <div className="flex items-center gap-2 mb-3">
            <BarChart3 className="w-4 h-4 text-muted-foreground" />
            <span className="text-xs font-medium text-muted-foreground">Métriques Globales</span>
          </div>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={chartData} barCategoryGap="20%">
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border, #333)" />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 10, fill: 'var(--color-muted-foreground, #888)' }}
                axisLine={{ stroke: 'var(--color-border, #333)' }}
              />
              <YAxis
                domain={[0, 1]}
                tick={{ fontSize: 10, fill: 'var(--color-muted-foreground, #888)' }}
                axisLine={{ stroke: 'var(--color-border, #333)' }}
                tickFormatter={(v: number) => `${(v * 100).toFixed(0)}%`}
              />
              <Tooltip
                formatter={(value: number, name: string) => [`${(value * 100).toFixed(2)}%`, name]}
                contentStyle={{
                  fontSize: '11px',
                  backgroundColor: 'var(--color-card, #1a1a2e)',
                  border: '1px solid var(--color-border, #333)',
                  borderRadius: '6px',
                }}
              />
              {chartData[0]?.previous !== undefined ? (
                <>
                  <Bar dataKey="previous" name="Précédent" fill="#555" radius={[2, 2, 0, 0]} />
                  <Bar dataKey="current" name="Actuel" fill="var(--color-signal, #6B4FBB)" radius={[2, 2, 0, 0]} />
                </>
              ) : (
                <Bar dataKey="current" name="Actuel" radius={[2, 2, 0, 0]}>
                  {chartData.map((entry, index) => (
                    <Cell key={index} fill={getBarColor(entry.current)} />
                  ))}
                </Bar>
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* 2c. Sections Accordion */}
      <div className="rounded-lg border border-border bg-card/50 divide-y divide-border">
        {report.sections.map((section, idx) => {
          const isOpen = expandedSections.has(idx)
          return (
            <div key={idx}>
              <button
                onClick={() => toggleSection(idx)}
                className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-accent/30 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <FileText className="w-3.5 h-3.5 text-muted-foreground" />
                  <span className="text-xs font-medium">{section.title}</span>
                  {section.hasData && (
                    <span className="text-[10px] text-[var(--color-ambre, #C17F4A)]">données</span>
                  )}
                </div>
                {isOpen
                  ? <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" />
                  : <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
                }
              </button>
              {isOpen && (
                <div className="px-4 pb-3">
                  <pre className="text-[11px] text-muted-foreground whitespace-pre-wrap font-mono leading-relaxed">
                    {section.content}
                  </pre>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )

  // ---- Section 3: History Timeline ----
  const historySection = data.history.length > 0 && (
    <div className="rounded-lg border border-border bg-card/50 p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-muted-foreground" />
          <span className="text-xs font-medium text-muted-foreground">Historique ({data.history.length})</span>
        </div>
        <button
          onClick={handleClearHistory}
          className="inline-flex items-center gap-1 text-[10px] text-destructive/70 hover:text-destructive transition-colors"
        >
          <Trash2 className="w-3 h-3" />
          Effacer l'historique
        </button>
      </div>
      <div className="max-h-96 overflow-y-auto space-y-2">
        {data.history.map((entry, idx) => (
          <div
            key={entry.id || idx}
            className="flex items-center gap-3 text-[11px] px-3 py-2 rounded-md border border-border/50 bg-background/30"
          >
            <span className="font-mono text-muted-foreground w-36 shrink-0">{formatDate(entry.generatedAt)}</span>
            <span className="font-mono text-foreground/70 w-24 shrink-0">{entry.version}</span>
            <span className="flex items-center gap-1">
              {STATUS_ICON[entry.status]}
              <span className={`${STATUS_BADGE_CLASS[entry.status]} font-mono`}>
                {entry.status}
              </span>
            </span>
            <span className="font-mono text-muted-foreground flex items-center gap-0.5">
              Δ F1: {formatF1Delta(entry.f1Delta)} {deltaIcon(entry.f1Delta)}
            </span>
            <span className="font-mono text-muted-foreground">
              {entry.regressionCount} reg.
            </span>
          </div>
        ))}
      </div>
    </div>
  )

  // ---- Section 4: Empty State ----
  const emptyState = !report && (
    <div className="text-center py-16 text-muted-foreground">
      <Shield className="w-12 h-12 mx-auto mb-4 opacity-30" />
      <p className="text-sm font-medium mb-1">Aucun rapport généré</p>
      <p className="text-xs max-w-md mx-auto leading-relaxed">
        Cliquez sur le bouton ci-dessus pour générer votre premier rapport de régression automatique.
      </p>
    </div>
  )

  return (
    <div className="space-y-4">
      {headerSection}
      {currentReportSection}
      {historySection}
      {emptyState}
    </div>
  )
}

export default RegressionReportsView