import { cn } from "@/lib/utils";
import type { HumanizationHeatmap as HumanizationHeatmapType } from "@/lib/forensicsV2";

interface HumanizationHeatmapProps {
  heatmap: HumanizationHeatmapType;
}

function barColor(level: number): string {
  if (level >= 66) return "bg-emerald-500";
  if (level >= 33) return "bg-amber-500";
  return "bg-[var(--color-signal)]";
}

function barBg(level: number): string {
  if (level >= 66) return "bg-emerald-500/10";
  if (level >= 33) return "bg-amber-500/10";
  return "bg-[var(--color-signal)]/10";
}

function levelLabel(level: number): string {
  if (level >= 80) return "Excellent";
  if (level >= 50) return "Moyen";
  return "Faible";
}

export function HumanizationHeatmap({ heatmap }: HumanizationHeatmapProps) {
  if (heatmap.entries.length === 0) {
    return (
      <div className="p-4 rounded-lg border border-border bg-card/50 text-xs text-muted-foreground text-center">
        Aucune donnée de heatmap disponible.
      </div>
    );
  }

  const avgColor = barColor(heatmap.averageLevel);
  const avgLabel = levelLabel(heatmap.averageLevel);

  return (
    <div className="space-y-3">
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
        Carte de chaleur — Humanisation
      </p>

      {/* Summary */}
      <div className="flex items-center gap-3 p-3 rounded-lg border border-border bg-card/50">
        <span className="text-xs text-muted-foreground">Moyenne</span>
        <span className={cn("text-sm font-bold", avgColor === "bg-emerald-500" ? "text-emerald-500" : avgColor === "bg-amber-500" ? "text-amber-500" : "text-[var(--color-signal)]")}>
          {heatmap.averageLevel}%
        </span>
        <span className="text-xs text-muted-foreground">— {avgLabel}</span>
      </div>

      {/* Bars */}
      <div className="space-y-1 max-h-[360px] overflow-y-auto pr-1">
        {heatmap.entries.map((e) => {
          const truncated = e.text.length > 50 ? e.text.slice(0, 50) + "…" : e.text;
          return (
            <div
              key={e.sentenceId}
              className="flex items-center gap-2 px-2 py-1 rounded text-xs"
            >
              <span className="w-5 shrink-0 text-muted-foreground font-mono text-[10px]">
                {e.sentenceId + 1}
              </span>
              <span className="flex-1 truncate text-foreground/80 leading-tight">
                {truncated}
              </span>
              <div className="w-24 shrink-0 h-2 rounded-full bg-muted/50 overflow-hidden">
                <div
                  className={cn("h-full rounded-full transition-all", barColor(e.humanizationLevel))}
                  style={{ width: `${Math.max(2, e.humanizationLevel)}%` }}
                />
              </div>
              <span className="w-8 shrink-0 text-right text-[10px] text-muted-foreground font-mono">
                {e.humanizationLevel}%
              </span>
              {e.transformationCount > 0 && (
                <span className="w-4 shrink-0 text-[10px] text-muted-foreground text-center">
                  {e.transformationCount}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}