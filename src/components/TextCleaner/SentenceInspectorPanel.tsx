/**
 * SentenceInspectorPanel — Detailed per-sentence inspection drawer.
 *
 * Shows metrics grid, triggered patterns, and actionable suggestions
 * for a selected sentence.
 */
// @ts-nocheck

//

import React from "react"
import { cn } from "@/lib/utils"
import type { SentenceTimelineEntry } from "@/lib/forensicsV2"
import type { AIAnalysisResult } from "@/lib/textAnalysis"
import type { SentenceInspection, SentenceInspectionMetrics, TriggeredPattern } from "@/lib/sentenceInspector"
import { inspectSentence } from "@/lib/sentenceInspector"
import { EvidenceCard } from "@/components/ui/cards"
import {
  X,
  Type,
  Ruler,
  PieChart,
  Link2,
  User,
  AlignLeft,
  HelpCircle,
  AlertTriangle,
  ArrowRightFromLine,
  Minus,
} from "lucide-react"

/* ── Props ──────────────────────────────────────────────────────── */

interface SentenceInspectorPanelProps {
  entry: SentenceTimelineEntry | null
  fullAnalysis: AIAnalysisResult
  onClose: () => void
}

/* ── Status badge config ────────────────────────────────────────── */

const statusBadge = {
  clean: "bg-emerald-500/15 text-emerald-600 border-emerald-500/30",
  suspicious: "bg-amber-500/15 text-amber-600 border-amber-500/30",
  flagged: "bg-[var(--color-signal)]/15 text-[var(--color-signal)] border-[var(--color-signal)]/30",
} as const

const statusLabel = {
  clean: "Propre",
  suspicious: "Suspect",
  flagged: "Signalé",
} as const

/* ── Metric item ────────────────────────────────────────────────── */

interface MetricItem {
  label: string
  value: string | number
  icon: React.ReactNode
  highlight?: boolean
}

function buildMetricItems(m: SentenceInspectionMetrics): MetricItem[] {
  return [
    {
      label: "Mots",
      value: m.wordCount,
      icon: <Type className="w-3.5 h-3.5" />,
    },
    {
      label: "Long. moy. mot",
      value: m.avgWordLength.toFixed(1),
      icon: <Ruler className="w-3.5 h-3.5" />,
    },
    {
      label: "Densité vocab.",
      value: `${(m.vocabularyDensity * 100).toFixed(0)}%`,
      icon: <PieChart className="w-3.5 h-3.5" />,
    },
    {
      label: "Connecteurs",
      value: m.connectorCount,
      icon: <Link2 className="w-3.5 h-3.5" />,
      highlight: m.connectorCount >= 2,
    },
    {
      label: "1re personne",
      value: m.firstPersonCount,
      icon: <User className="w-3.5 h-3.5" />,
    },
    {
      label: "Ponctuation",
      value: m.punctuationCount,
      icon: <AlignLeft className="w-3.5 h-3.5" />,
    },
    {
      label: "Question ?",
      value: m.hasQuestion ? "Oui" : "Non",
      icon: <HelpCircle className="w-3.5 h-3.5" />,
      highlight: m.hasQuestion,
    },
    {
      label: "Exclamation !",
      value: m.hasExclamation ? "Oui" : "Non",
      icon: <AlertTriangle className="w-3.5 h-3.5" />,
      highlight: m.hasExclamation,
    },
    {
      label: "Point-virgule",
      value: m.hasSemicolon ? "Oui" : "Non",
      icon: <Minus className="w-3.5 h-3.5" />,
      highlight: m.hasSemicolon,
    },
    {
      label: "Déb. connecteur",
      value: m.startsWithConnector ? "Oui" : "Non",
      icon: <ArrowRightFromLine className="w-3.5 h-3.5" />,
      highlight: m.startsWithConnector,
    },
    {
      label: "Fin adverbe",
      value: m.endsWithAdverb ? "Oui" : "Non",
      icon: <CircleDot className="w-3.5 h-3.5" />,
      highlight: m.endsWithAdverb,
    },
  ]
}

/* ── Component ──────────────────────────────────────────────────── */

export const SentenceInspectorPanel: React.FC<SentenceInspectorPanelProps> = ({
  entry,
  fullAnalysis,
  onClose,
}) => {
  if (!entry) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-6 text-xs text-muted-foreground text-center">
        <span className="text-2xl mb-3 opacity-30">🔍</span>
        <p>Cliquez sur une phrase dans la timeline pour l'inspecter en détail.</p>
      </div>
    )
  }

  const inspection: SentenceInspection = inspectSentence(entry, fullAnalysis)
  const metricItems = buildMetricItems(inspection.metrics)
  const truncatedText = entry.text.length > 120 ? entry.text.slice(0, 120) + "…" : entry.text

  return (
    <div className="h-full flex flex-col">
      {/* ── Header ─────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between gap-2 mb-4">
        <div className="flex-1 min-w-0">
          <p className="text-xs text-muted-foreground font-medium mb-1 uppercase tracking-wider">
            Phrase #{entry.sentenceId + 1}
          </p>
          <p className="text-sm text-foreground/90 leading-relaxed line-clamp-3">
            {truncatedText}
          </p>
          <div className="flex items-center gap-2 mt-2">
            <span
              className={cn(
                "inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold font-machine border",
                "bg-[var(--color-signal)]/10 text-[var(--color-signal)] border-[var(--color-signal)]/30",
              )}
            >
              {entry.aiScore}%
            </span>
            <span
              className={cn(
                "inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium border",
                statusBadge[entry.status],
              )}
            >
              {statusLabel[entry.status]}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 p-1.5 rounded-md hover:bg-accent/60 text-muted-foreground hover:text-foreground transition-colors"
          aria-label="Fermer l'inspecteur"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* ── Metrics Grid ───────────────────────────────────────────── */}
      <div className="mb-4">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
          Métriques
        </p>
        <div className="grid grid-cols-3 gap-2">
          {metricItems.map((item) => (
            <div
              key={item.label}
              className={cn(
                "p-2.5 rounded-lg border bg-card/60 flex flex-col gap-1",
                item.highlight
                  ? "border-ambre/30 bg-ambre/5"
                  : "border-border",
              )}
            >
              <div className="flex items-center gap-1.5">
                <span className={cn(
                  "shrink-0",
                  item.highlight ? "text-ambre" : "text-muted-foreground",
                )}>
                  {item.icon}
                </span>
                <span className="text-[10px] text-muted-foreground truncate">{item.label}</span>
              </div>
              <span className={cn(
                "text-sm font-bold font-machine leading-none",
                item.highlight ? "text-ambre" : "text-foreground",
              )}>
                {item.value}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Triggered Patterns ─────────────────────────────────────── */}
      {inspection.triggeredPatterns.length > 0 && (
        <div className="mb-4">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
            Motifs détectés ({inspection.triggeredPatterns.length})
          </p>
          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {inspection.triggeredPatterns.map((pat, i) => (
              <EvidenceCard
                key={i}
                title={pat.issue}
                impact={pat.severity}
                confidence={pat.confidence}
                description={pat.recommendation}
              />
            ))}
          </div>
        </div>
      )}

      {/* ── Suggestions ────────────────────────────────────────────── */}
      {inspection.suggestions.length > 0 && (
        <div className="flex-1">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
            Suggestions d'amélioration
          </p>
          <ol className="space-y-1.5">
            {inspection.suggestions.map((sug, i) => (
              <li
                key={i}
                className={cn(
                  "flex items-start gap-2 text-xs text-foreground/80 leading-relaxed",
                  "p-2 rounded-md bg-card/40 border border-border/50",
                )}
              >
                <span className="shrink-0 w-5 h-5 rounded-full bg-ambre/10 text-ambre text-[10px] font-bold font-machine flex items-center justify-center mt-0.5">
                  {i + 1}
                </span>
                <span>{sug}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  )
}