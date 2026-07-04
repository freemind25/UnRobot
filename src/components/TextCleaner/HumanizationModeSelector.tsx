/**
 * HumanizationModeSelector — Phase 5
 * 7 stylistic modes displayed as a compact card grid.
 */

import React from 'react'
import { cn } from '@/lib/utils'
import { HUMANIZE_MODES, type HumanizeModeV2 } from '@/lib/humanizationV2'

const MODE_ICONS: Record<HumanizeModeV2, string> = {
  natural: '💬', academic: '🎓', business: '💼',
  journalistic: '📰', creative: '🎨', seo: '🔍', technical: '⚙️',
}

interface HumanizationModeSelectorProps {
  selectedMode: HumanizeModeV2
  onModeChange: (mode: HumanizeModeV2) => void
  className?: string
}

export const HumanizationModeSelector: React.FC<HumanizationModeSelectorProps> = ({
  selectedMode, onModeChange, className,
}) => (
  <div className={cn('space-y-3', className)}>
    <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
      Mode d'humanisation
    </div>
    <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2">
      {(Object.keys(HUMANIZE_MODES) as HumanizeModeV2[]).map((mode) => {
        const cfg = HUMANIZE_MODES[mode]
        const active = mode === selectedMode
        return (
          <button
            key={mode}
            onClick={() => onModeChange(mode)}
            className={cn(
              'text-left p-3 rounded-lg border transition-all',
              active
                ? 'border-[var(--color-signal)] bg-[var(--color-signal)]/10'
                : 'border-border bg-card/50 hover:bg-card/80 hover:border-border/80',
            )}
            aria-pressed={active}
          >
            <div className="flex items-center gap-2 mb-1">
              <span className="text-base">{MODE_ICONS[mode]}</span>
              <span className={cn('text-xs font-medium', active ? 'text-[var(--color-signal)]' : 'text-foreground')}>
                {cfg.labelFr}
              </span>
            </div>
            <p className="text-[10px] text-muted-foreground leading-relaxed line-clamp-2">
              {cfg.description}
            </p>
          </button>
        )
      })}
    </div>
  </div>
)