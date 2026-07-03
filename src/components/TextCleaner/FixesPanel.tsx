import React, { useMemo, useState, useCallback } from "react";
import type { AIAnalysisResult } from "@/hooks/useAIDetector";
import type { SuggestedFix, FixEngineResult } from "@/lib/knowledge/types";
import { generateFixes } from "@/lib/fixEngine";
import { MetricCard, EvidenceCard } from "@/components/ui/cards";
import {
  Wrench,
  ChevronDown,
  ChevronRight,
  Zap,
  Lightbulb,
  ArrowRightLeft,
  ChevronsDownUp,
  ChevronsUpDown,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

/* ── Helpers ──────────────────────────────────────────────────── */

const IMPACT_CONFIG: Record<string, { label: string; color: string; bg: string; border: string; icon: LucideIcon }> = {
  high: {
    label: "Impact fort",
    color: "text-destructive",
    bg: "bg-destructive/5",
    border: "border-destructive/20",
    icon: Zap,
  },
  medium: {
    label: "Impact moyen",
    color: "text-warning",
    bg: "bg-warning/5",
    border: "border-warning/20",
    icon: Zap,
  },
  low: {
    label: "Impact faible",
    color: "text-success",
    bg: "bg-success/5",
    border: "border-success/20",
    icon: Zap,
  },
};

function getImpactConfig(impact?: "high" | "medium" | "low") {
  return IMPACT_CONFIG[impact ?? "low"] ?? IMPACT_CONFIG.low;
}

function getScoreVariant(score: number): "signal" | "ambre" | "neutral" {
  if (score >= 60) return "signal";
  if (score >= 30) return "neutral";
  return "ambre";
}

/* ── Single Fix Card (v2) ──────────────────────────────────────── */

const FixCard: React.FC<{ fix: SuggestedFix; index: number; forceOpen?: boolean }> = ({ fix, index, forceOpen }) => {
  const [localOpen, setLocalOpen] = useState(index < 3);
  const open = forceOpen !== undefined ? forceOpen : localOpen;
  const impact = getImpactConfig(fix.estimatedImpact);
  const ImpactIcon = impact.icon;

  return (
    <div className={cn("rounded-lg border overflow-hidden transition-all duration-200", impact.border, impact.bg)}>
      <button
        type="button"
        className="w-full flex items-center gap-2.5 p-3 text-left hover:bg-background/30 transition-colors"
        onClick={() => setLocalOpen(!localOpen)}
        aria-expanded={open}
      >
        <span className="text-[10px] font-bold text-muted-foreground w-4 shrink-0 text-right font-machine">
          {fix.priority}
        </span>
        {open ? (
          <ChevronDown className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
        )}
        <span className="text-sm font-medium flex-1 min-w-0 truncate">{fix.category}</span>
        <ImpactIcon className={cn("w-3.5 h-3.5 shrink-0", impact.color)} />
        <span className={cn("text-[10px] font-semibold px-1.5 py-0.5 rounded font-machine hidden sm:inline", impact.color, impact.bg)}>
          {impact.label}
        </span>
      </button>

      {open && (
        <div className="px-3 pb-3 pt-0 space-y-2.5 animate-fade-in">
          <p className="text-xs text-foreground/90">{fix.problem}</p>
          <p className="text-xs text-muted-foreground leading-relaxed">{fix.explanation}</p>

          {fix.suggestions.length > 0 && (
            <EvidenceCard
              title="Suggestions"
              impact="low"
              suggestions={fix.suggestions}
              className="!p-2.5 !rounded-md"
            />
          )}

          {fix.examples && fix.examples.length > 0 && (
            <div className="space-y-1.5">
              <h5 className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider font-machine flex items-center gap-1">
                <ArrowRightLeft className="w-3 h-3" /> Avant / Après
              </h5>
              {fix.examples.map((ex, i) => (
                <div key={i} className="space-y-1 text-xs font-machine">
                  <div className="flex items-start gap-1.5">
                    <span className="shrink-0 text-[10px] text-destructive/70 w-12">avant</span>
                    <span className="text-muted-foreground line-through decoration-destructive/40">{ex.before}</span>
                  </div>
                  <div className="flex items-start gap-1.5">
                    <span className="shrink-0 text-[10px] text-success/70 w-12">après</span>
                    <span className="text-success/90">{ex.after}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {fix.humanizerRuleType && (
            <span className="inline-block text-[10px] px-1.5 py-0.5 rounded bg-signal/10 text-signal font-machine font-medium">
              {fix.humanizerRuleType}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

/* ── Panel ────────────────────────────────────────────────────── */

interface FixesPanelProps {
  result: AIAnalysisResult | null;
}

export const FixesPanel: React.FC<FixesPanelProps> = ({ result }) => {
  const [expandAll, setExpandAll] = useState<boolean | undefined>(undefined);

  const fixesResult: FixEngineResult | null = useMemo(() => {
    if (!result || result.score === 0) return null;
    return generateFixes(result);
  }, [result]);

  const toggleExpandAll = useCallback(() => {
    setExpandAll((prev) => (prev === undefined ? true : prev === true ? false : undefined));
  }, []);

  if (!fixesResult || fixesResult.fixes.length === 0) {
    return null;
  }

  const reduction = fixesResult.currentScore - fixesResult.estimatedScoreAfter;
  const expandLabel = expandAll === true ? "Réduire tout" : expandAll === false ? "Ouvrir tout" : "Ouvrir tout";

  return (
    <div className="space-y-3 p-6 rounded-lg border border-border bg-card/80 animate-fade-in" role="region" aria-label="Suggestions de correction">
      {/* Header + collapse/expand */}
      <div className="flex items-center gap-2.5">
        <Wrench className="w-4 h-4 text-signal" />
        <h3 className="text-sm font-semibold">Suggestions de correction</h3>
        <span className="text-[10px] font-machine text-muted-foreground">
          {fixesResult.totalIssues} problème{fixesResult.totalIssues > 1 ? "s" : ""} · {fixesResult.fixes.length} suggestion{fixesResult.fixes.length > 1 ? "s" : ""}
        </span>
        <button
          type="button"
          onClick={toggleExpandAll}
          className="ml-auto flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors font-machine"
          aria-label={expandLabel}
        >
          {expandAll === true ? <ChevronsUpDown className="w-3 h-3" /> : <ChevronsDownUp className="w-3 h-3" />}
          {expandLabel}
        </button>
      </div>

      {/* Score estimate — MetricCards */}
      <div className="grid grid-cols-3 gap-3">
        <MetricCard
          score={fixesResult.currentScore}
          label="IA actuel"
          variant="signal"
        />
        <MetricCard
          score={fixesResult.estimatedScoreAfter}
          label="Estimé après fixes"
          variant="ambre"
          trend={-reduction}
        />
        <div className="p-4 rounded-xl border border-border bg-card/80 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold font-machine text-success">-{reduction}</span>
          <span className="text-[10px] font-machine text-muted-foreground mt-1">points gagnés</span>
        </div>
      </div>

      {/* Fix cards */}
      <div className="space-y-2">
        {fixesResult.fixes.map((fix, i) => (
          <FixCard key={fix.detailId} fix={fix} index={i} forceOpen={expandAll} />
        ))}
      </div>
    </div>
  );
};