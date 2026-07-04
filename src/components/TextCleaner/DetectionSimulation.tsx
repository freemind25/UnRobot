import { cn } from "@/lib/utils";
import type { DetectionSimulationResult, DetectionObservation } from "@/lib/forensicsV2";
import { Info, AlertTriangle, AlertCircle } from "lucide-react";

interface DetectionSimulationProps {
  simulation: DetectionSimulationResult;
}

const assessmentConfig = {
  natural: { badge: "bg-emerald-500/15 text-emerald-600", label: "Naturel" },
  ambiguous: { badge: "bg-amber-500/15 text-amber-600", label: "Ambigu" },
  suspicious: { badge: "bg-[var(--color-signal)]/15 text-[var(--color-signal)]", label: "Suspect" },
} as const;

const severityIcons: Record<DetectionObservation["severity"], React.ReactNode> = {
  info: <Info className="w-3 h-3 text-muted-foreground shrink-0 mt-0.5" />,
  warning: <AlertTriangle className="w-3 h-3 text-amber-500 shrink-0 mt-0.5" />,
  alert: <AlertCircle className="w-3 h-3 text-[var(--color-signal)] shrink-0 mt-0.5" />,
};

export function DetectionSimulation({ simulation }: DetectionSimulationProps) {
  if (simulation.axes.length === 0) {
    return (
      <div className="p-4 rounded-lg border border-border bg-card/50 text-xs text-muted-foreground text-center">
        Aucune simulation disponible.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
        Simulation de détection — 4 axes
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {simulation.axes.map((axis) => {
          const cfg = assessmentConfig[axis.assessment];
          return (
            <div
              key={axis.id}
              className="p-4 rounded-lg border border-border bg-card/50 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-foreground/90">
                  {axis.labelFr}
                </span>
                <span
                  className={cn("px-2 py-0.5 rounded text-[10px] font-medium", cfg.badge)}
                >
                  {cfg.label}
                </span>
              </div>
              <p className="text-[10px] text-muted-foreground leading-snug">
                {axis.description}
              </p>
              <ul className="space-y-1.5 mt-2">
                {axis.observations.map((obs, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-xs">
                    {severityIcons[obs.severity]}
                    <span className="text-foreground/80 leading-tight">{obs.finding}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}