import React, { useState } from "react";
import type { AnalysisDetail } from "@/lib/textAnalysis";
import { ZoneLabel } from "./Header";
import { cn } from "@/lib/utils";
import { ChevronDown, ChevronRight, Zap, Gauge, Brain, ArrowDown } from "lucide-react";

interface RuleInspectorProps {
  details: AnalysisDetail[];
}

const IMPACT_ICON = { high: Zap, medium: Gauge, low: Gauge } as const;
const IMPACT_COLOR = {
  high: "text-destructive",
  medium: "text-warning",
  low: "text-success",
} as const;

const DetailRow: React.FC<{ d: AnalysisDetail; index: number }> = ({ d, index }) => {
  const [open, setOpen] = useState(false);
  const Icon = IMPACT_ICON[d.impact ?? d.severity];
  const color = IMPACT_COLOR[d.impact ?? d.severity];

  return (
    <div className="border border-border rounded-lg overflow-hidden transition-colors hover:border-border/80">
      <button
        type="button"
        className="w-full flex items-center gap-2 p-3 text-left bg-card/60 hover:bg-card/80 transition-colors"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        {open ? <ChevronDown className="w-3.5 h-3.5 text-muted-foreground shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 text-muted-foreground shrink-0" />}
        <Icon className={cn("w-3.5 h-3.5 shrink-0", color)} />
        <span className="text-sm font-medium flex-1 min-w-0 truncate">{d.category}</span>
        {d.confidence != null && (
          <span className="text-[10px] font-machine text-muted-foreground shrink-0">
            {d.confidence}%
          </span>
        )}
        {d.expectedGain && (
          <span className="text-[10px] font-machine text-destructive shrink-0 flex items-center gap-0.5">
            <ArrowDown className="w-2.5 h-2.5" />{d.expectedGain}
          </span>
        )}
      </button>

      {open && (
        <div className="px-3 pb-3 space-y-2 border-t border-border/50 pt-2">
          <p className="text-xs text-muted-foreground">{d.issue}</p>

          {d.explanation && (
            <p className="text-xs text-foreground/80 bg-muted/30 rounded p-2 leading-relaxed">
              {d.explanation}
            </p>
          )}

          {d.recommendation && (
            <div className="flex items-start gap-1.5">
              <Brain className="w-3 h-3 text-primary shrink-0 mt-0.5" />
              <span className="text-xs text-primary">{d.recommendation}</span>
            </div>
          )}

          {d.examples && d.examples.length > 0 && (
            <div className="space-y-1">
              <span className="text-[10px] text-muted-foreground font-medium">Exemples :</span>
              {d.examples.slice(0, 3).map((ex, i) => (
                <div key={i} className="text-[11px] text-muted-foreground bg-muted/50 rounded px-2 py-1 truncate font-mono">
                  « {ex} »
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const RuleInspector: React.FC<RuleInspectorProps> = ({ details }) => {
  if (!details || details.length === 0) return null;

  const sorted = [...details].sort((a, b) => {
    const order = { high: 0, medium: 1, low: 2 };
    return (order[a.impact ?? a.severity] ?? 2) - (order[b.impact ?? b.severity] ?? 2);
  });

  return (
    <div className="space-y-3 p-4 sm:p-6 rounded-lg border border-border bg-card/80 animate-fade-in" role="region" aria-label="Inspecteur de règles">
      <ZoneLabel variant="machine">Rule Inspector</ZoneLabel>
      <p className="text-xs text-muted-foreground">
        Exploration détaillée de chaque signal détecté, avec confiance, explication et gain estimé.
      </p>
      <div className="space-y-2">
        {sorted.map((d, i) => (
          <DetailRow key={i} d={d} index={i} />
        ))}
      </div>
    </div>
  );
};
