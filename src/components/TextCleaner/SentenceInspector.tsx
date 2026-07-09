/**
 * Sentence Inspector — Phase 9
 *
 * Shows detailed analysis for a single sentence:
 * all metric scores, triggered patterns, forensic indicators, suggested fixes.
 */

import React from 'react'
import type { SentenceTimelineEntry } from '@/lib/forensicsV2'
import type { AnalysisDetail } from '@/lib/textAnalysis'
import { AlertTriangle, CheckCircle, XCircle, Lightbulb } from 'lucide-react'

interface SentenceInspectorProps {
  entry: SentenceTimelineEntry | null
  allDetails: AnalysisDetail[]
  onApplyFix?: (detail: AnalysisDetail) => void
}

export function SentenceInspector({ entry, allDetails, onApplyFix }: SentenceInspectorProps) {
  if (!entry) {
    return (
      <div className="p-4 rounded-lg border border-border bg-card/50 text-xs text-muted-foreground text-center">
        Cliquez sur une phrase dans la timeline pour inspecter ses détails.
      </div>
    )
  }

  const sentenceDetails = allDetails.filter(d => d.sentenceId === entry.sentenceId)

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="p-3 rounded-lg border border-border bg-card/50 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Phrase #{entry.sentenceId + 1}
          </span>
          <span className={`text-xs font-bold px-2 py-0.5 rounded ${
            entry.status === 'flagged' ? 'bg-destructive/10 text-destructive' :
            entry.status === 'suspicious' ? 'bg-warning/10 text-warning' :
            'bg-success/10 text-success'
          }`}>
            {entry.aiScore}% IA
          </span>
        </div>
        <p className="text-sm text-foreground leading-relaxed">{entry.text}</p>
        <div className="flex gap-3 text-[10px] text-muted-foreground">
          <span>{entry.wordCount} mots</span>
          <span>{entry.patternCount} pattern(s)</span>
          <span>{sentenceDetails.length} détail(s)</span>
        </div>
      </div>

      {/* Pattern details from timeline entry */}
      {entry.details.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Signaux détectés
          </p>
          {entry.details.map((d, i) => (
            <div key={i} className="flex items-start gap-2 p-2 rounded border border-border bg-card/30 text-xs">
              {d.severity === 'high' ? <XCircle className="w-3.5 h-3.5 text-destructive shrink-0 mt-0.5" /> :
               d.severity === 'medium' ? <AlertTriangle className="w-3.5 h-3.5 text-warning shrink-0 mt-0.5" /> :
               <CheckCircle className="w-3.5 h-3.5 text-success shrink-0 mt-0.5" />}
              <div className="flex-1 min-w-0">
                <div className="font-medium text-foreground">{d.category}</div>
                {d.issue && <div className="text-muted-foreground mt-0.5">{d.issue}</div>}
                {d.explanation && <div className="text-muted-foreground/70 mt-0.5 italic">{d.explanation}</div>}
              </div>
              {d.confidence != null && (
                <span className="text-[10px] font-mono text-muted-foreground shrink-0">{Math.round(d.confidence * 100)}%</span>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Suggested fixes */}
      {sentenceDetails.length > 0 && sentenceDetails.some(d => d.recommendation) && (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Recommandations
          </p>
          {sentenceDetails.filter(d => d.recommendation).map((d, i) => (
            <div key={i} className="p-2 rounded border border-border bg-card/30 text-xs space-y-1">
              <div className="flex items-start gap-2">
                <Lightbulb className="w-3.5 h-3.5 text-[var(--color-human)] shrink-0 mt-0.5" />
                <div className="flex-1">
                  <div className="font-medium text-foreground">{d.category}</div>
                  <div className="text-muted-foreground">{d.recommendation}</div>
                  {d.expectedGain && (
                    <div className="text-success text-[10px] mt-0.5">Gain estimé : {d.expectedGain}</div>
                  )}
                </div>
              </div>
              {onApplyFix && (
                <button
                  onClick={() => onApplyFix(d)}
                  className="ml-5.5 mt-1 text-[10px] text-[var(--color-signal)] hover:underline"
                >
                  Appliquer cette correction
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {sentenceDetails.length === 0 && entry.details.length === 0 && (
        <div className="text-center py-6 text-xs text-success">
          <CheckCircle className="w-5 h-5 mx-auto mb-1" />
          Aucun signal détecté pour cette phrase.
        </div>
      )}
    </div>
  )
}