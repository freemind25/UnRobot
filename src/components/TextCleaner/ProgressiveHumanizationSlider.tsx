/**
 * ProgressiveHumanizationSlider — Phase 5
 * 5-stop slider (0/25/50/75/100) with feature flags.
 */

import React from 'react'
import { cn } from '@/lib/utils'
import { PROGRESSIVE_LEVELS, type HumanizationLevel } from '@/lib/humanizationV2'
import { Check, X } from 'lucide-react'

const LEVELS = [0, 25, 50, 75, 100] as const

interface ProgressiveHumanizationSliderProps {
  level: HumanizationLevel
  onLevelChange: (level: HumanizationLevel) => void
  className?: string
}

export const ProgressiveHumanizationSlider: React.FC<ProgressiveHumanizationSliderProps> = ({
  level, onLevelChange, className,
}) => {
  const cfg = PROGRESSIVE_LEVELS[level]

  return (
    <div className={cn('space-y-3', className)}>
      <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
        Intensité : {cfg.label}
      </div>

      {/* Slider track with stops */}
      <div className="relative px-2">
        <input
          type="range"
          min={0} max={100} step={25}
          value={level}
          onChange={(e) => onLevelChange(Number(e.target.value) as HumanizationLevel)}
          className="w-full h-1.5 rounded-full appearance-none cursor-pointer"
          style={{
            background: `linear-gradient(to right, var(--color-signal) ${level}%, var(--color-muted) ${level}%)`,
          }}
          aria-label={`Niveau d'humanisation : ${level}%`}
        />
        {/* Stop markers */}
        <div className="relative flex justify-between mt-1">
          {LEVELS.map((l) => (
            <button
              key={l}
              onClick={() => onLevelChange(l)}
              className={cn(
                'w-3 h-3 rounded-full border-2 transition-colors -mt-0.5',
                l <= level
                  ? 'bg-[var(--color-signal)] border-[var(--color-signal)]'
                  : 'bg-transparent border-muted-foreground/30 hover:border-muted-foreground/60',
              )}
              aria-label={`${l}%`}
            />
          ))}
        </div>
        <div className="flex justify-between text-[10px] font-mono text-muted-foreground mt-0.5">
          {LEVELS.map((l) => (
            <span key={l} className={cn(l <= level && 'text-foreground')}>
              {l}
            </span>
          ))}
        </div>
      </div>

      {/* Description + feature flags */}
      <p className="text-xs text-muted-foreground">{cfg.description}</p>
      <div className="flex flex-wrap gap-3 text-[10px]">
        {([
          ['Structural', cfg.structuralChanges],
          ['Vocabulaire', cfg.vocabularyChanges],
          ['Connecteurs', cfg.connectorChanges],
        ] as const).map(([label, enabled]) => (
          <span key={label} className={cn('flex items-center gap-1', enabled ? 'text-success' : 'text-muted-foreground/50')}>
            {enabled ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
            {label}
          </span>
        ))}
      </div>
    </div>
  )
}