/**
 * Transformation Replay UI — Phase 9
 *
 * Stepper showing each transformation with its score impact.
 */

import React, { useState } from 'react'
import type { TransformationReplay } from '@/lib/forensicsV2'
import { ChevronRight, ChevronDown, CheckCircle } from 'lucide-react'

interface TransformationReplayProps {
  replay: TransformationReplay | null
}

export function TransformationReplayView({ replay }: TransformationReplayProps) {
  const [expanded, setExpanded] = useState<number | null>(null)

  if (!replay || replay.steps.length === 0) {
    return (
      <div className="p-4 rounded-lg border border-border bg-card/50 text-xs text-muted-foreground text-center">
        Lancez une humanisation pour voir le replay des transformations.
      </div>
    )
  }

  const improvement = replay.originalScore - replay.finalScore

  return (
    <div className="space-y-3">
      {/* Summary */}
      <div className="p-3 rounded-lg border border-border bg-card/50">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Replay ({replay.steps.length} étapes)
          </span>
          <span className="text-xs text-success font-medium">
            {improvement > 0 ? `-${improvement} pts` : improvement < 0 ? `+${Math.abs(improvement)} pts` : '0 pts'}
          </span>
        </div>
        <div className="flex items-center gap-3 mt-2">
          <div className="text-[10px] text-muted-foreground">Avant</div>
          <div className="flex-1 h-1.5 rounded-full bg-secondary overflow-hidden">
            <div
              className="h-full rounded-full bg-[var(--color-signal)] transition-all"
              style={{ width: `${100 - replay.originalScore}%` }}
            />
          </div>
          <div className="text-[10px] font-medium">{replay.originalScore}%</div>
          <div className="text-muted-foreground/40">→</div>
          <div className="text-[10px] font-medium text-success">{replay.finalScore}%</div>
        </div>
      </div>

      {/* Steps */}
      <div className="space-y-1 max-h-[360px] overflow-y-auto pr-1">
        {replay.steps.map((step, i) => {
          const isOpen = expanded === i
          const score = replay.scoreAfterEachStep[i]
          return (
            <div key={step.step} className="rounded border border-border bg-card/30">
              <button
                type="button"
                onClick={() => setExpanded(isOpen ? null : i)}
                className="w-full flex items-center gap-2 px-2.5 py-2 text-xs text-left hover:bg-accent/30 transition-colors"
              >
                <span className="w-5 shrink-0 text-muted-foreground font-mono text-[10px]">{step.step}</span>
                <span className="flex-1 truncate text-foreground">{step.ruleId}</span>
                <span className="text-[10px] text-muted-foreground">{score}%</span>
                {isOpen ? <ChevronDown className="w-3 h-3 text-muted-foreground shrink-0" />
                         : <ChevronRight className="w-3 h-3 text-muted-foreground shrink-0" />}
              </button>
              {isOpen && (
                <div className="px-2.5 pb-2.5 space-y-1.5 border-t border-border/50 pt-2">
                  <div className="text-xs">
                    <span className="text-destructive line-through">{step.before}</span>
                    {' → '}
                    <span className="text-success">{step.after}</span>
                  </div>
                  <div className="text-[10px] text-muted-foreground italic">{step.explanation}</div>
                  <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                    <CheckCircle className="w-3 h-3 text-success" />
                    Accepté
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}