import { cn } from "@/lib/utils";
import type { SentenceTimelineEntry } from "@/lib/forensicsV2";

interface SentenceTimelineProps {
  entries: SentenceTimelineEntry[];
  onSentenceClick?: (id: number) => void;
}

const statusConfig = {
  clean: {
    bar: "bg-emerald-500/20 border-emerald-500/40",
    badge: "bg-emerald-500/15 text-emerald-600",
    label: "OK",
  },
  suspicious: {
    bar: "bg-amber-500/20 border-amber-500/40",
    badge: "bg-amber-500/15 text-amber-600",
    label: "⚠",
  },
  flagged: {
    bar: "border-[var(--color-signal)]/40",
    badge: "bg-[var(--color-signal)]/15 text-[var(--color-signal)]",
    label: "✕",
  },
} as const;

export function SentenceTimeline({ entries, onSentenceClick }: SentenceTimelineProps) {
  if (entries.length === 0) {
    return (
      <div className="p-4 rounded-lg border border-border bg-card/50 text-xs text-muted-foreground text-center">
        Lancez l'analyse pour voir la chronologie des phrases.
      </div>
    );
  }

  return (
    <div className="space-y-1">
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
        Chronologie des phrases
      </p>
      <div className="space-y-0.5 max-h-[420px] overflow-y-auto pr-1">
        {entries.map((e) => {
          const cfg = statusConfig[e.status];
          const truncated = e.text.length > 50 ? e.text.slice(0, 50) + "…" : e.text;
          return (
            <button
              key={e.sentenceId}
              type="button"
              onClick={() => onSentenceClick?.(e.sentenceId)}
              className={cn(
                "w-full flex items-center gap-2 px-2 py-1.5 rounded border text-xs transition-colors text-left",
                "hover:bg-accent/40",
                e.status === "flagged"
                  ? "bg-[var(--color-signal)]/5 border-[var(--color-signal)]/30"
                  : e.status === "suspicious"
                    ? "bg-amber-500/5 border-amber-500/20"
                    : "bg-card/30 border-border/50",
                onSentenceClick && "cursor-pointer"
              )}
            >
              <span className="w-5 shrink-0 text-muted-foreground font-mono text-[10px]">
                {e.sentenceId + 1}
              </span>
              <div
                className={cn(
                  "h-5 rounded-sm shrink-0 border",
                  e.status === "clean" && "w-1 bg-emerald-500 border-emerald-500",
                  e.status === "suspicious" && "w-1.5 bg-amber-500 border-amber-500",
                  e.status === "flagged" && "w-2 bg-[var(--color-signal)] border-[var(--color-signal)]"
                )}
              />
              <span className="flex-1 truncate text-foreground/80 leading-tight">
                {truncated}
              </span>
              <span
                className={cn(
                  "shrink-0 px-1.5 py-0.5 rounded text-[10px] font-medium",
                  cfg.badge
                )}
              >
                {e.aiScore}%
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}