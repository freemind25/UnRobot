import React, { useMemo, useState, useCallback } from "react";
import type { AIAnalysisResult } from "@/hooks/useAIDetector";
import type { SuggestedFix, FixEngineResult } from "@/lib/knowledge/types";
import { generateFixes } from "@/lib/fixEngine";
import {
  Wrench,
  ArrowDown,
  ChevronDown,
  ChevronRight,
  Zap,
  Gauge,
  AlertTriangle,
  Lightbulb,
  ArrowRightLeft,
  ChevronsDownUp,
  ChevronsUpDown,
} from "lucide-react";

/* ── Helpers ──────────────────────────────────────────────────── */

const IMPACT_CONFIG: Record<string, { label: string; color: string; bg: string; border: string; icon: React.ReactNode }> = {
  high: {
    label: "Impact fort",
    color: "text-destructive",
    bg: "bg-destructive/10",
    border: "border-destructive/30",
    icon: <Zap className="w-3.5 h-3.5 text-destructive" />,
  },
  medium: {
    label: "Impact moyen",
    color: "text-warning",
    bg: "bg-warning/10",
    border: "border-warning/30",
    icon: <Gauge className="w-3.5 h-3.5 text-warning" />,
  },
  low: {
    label: "Impact faible",
    color: "text-success",
    bg: "bg-success/10",
    border: "border-success/30",
    icon: <Gauge className="w-3.5 h-3.5 text-success" />,
  },
};

function getImpactConfig(impact?: "high" | "medium" | "low") {
  return IMPACT_CONFIG[impact ?? "low"] ?? IMPACT_CONFIG.low;
}

/* ── Single Fix Card ──────────────────────────────────────────── */

const FixCard: React.FC<{ fix: SuggestedFix; index: number; forceOpen?: boolean }> = ({ fix, index, forceOpen }) => {
  const [localOpen, setLocalOpen] = useState(index < 3);
  const open = forceOpen !== undefined ? forceOpen : localOpen;
  const impact = getImpactConfig(fix.estimatedImpact);

  return (
    <div className={`rounded-md border ${impact.border} ${impact.bg} overflow-hidden`}>
      <button
        type="button"
        className="w-full flex items-center gap-2.5 p-3 text-left hover:bg-background/30 transition-colors"
        onClick={() => setLocalOpen(!localOpen)}
        aria-expanded={open}
      >
        <span className="text-xs font-bold text-muted-foreground w-5 shrink-0 text-right">
          #{fix.priority}
        </span>
        {open ? (
          <ChevronDown className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
        )}
        <span className="text-sm font-medium flex-1 min-w-0 truncate">{fix.category}</span>
        {impact.icon}
        <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${impact.color} ${impact.bg} hidden sm:inline`}>
          {impact.label}
        </span>
      </button>

      {open && (
        <div className="px-3 pb-3 pt-0 space-y-2.5 animate-fade-in">
          <p className="text-xs text-foreground/90">{fix.problem}</p>
          <p className="text-xs text-muted-foreground leading-relaxed">{fix.explanation}</p>

          {fix.suggestions.length > 0 && (
            <div className="space-y-1.5">
              <h5 className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                <Lightbulb className="w-3 h-3" /> Suggestions
              </h5>
              <ul className="space-y-1">
                {fix.suggestions.map((s, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-xs text-primary">
                    <ArrowRightLeft className="w-3 h-3 mt-0.5 shrink-0 opacity-70" />
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {fix.examples && fix.examples.length > 0 && (
            <div className="space-y-1.5">
              <h5 className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" /> Avant / Après
              </h5>
              {fix.examples.map((ex, i) => (
                <div key={i} className="space-y-1 text-xs">
                  <div className="flex items-start gap-1.5">
                    <span className="shrink-0 text-[10px] font-mono text-destructive/70 w-12">avant</span>
                    <span className="text-muted-foreground line-through decoration-destructive/40">{ex.before}</span>
                  </div>
                  <div className="flex items-start gap-1.5">
                    <span className="shrink-0 text-[10px] font-mono text-success/70 w-12">après</span>
                    <span className="text-success/90">{ex.after}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {fix.humanizerRuleType && (
            <span className="inline-block text-[10px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-medium">
              Règle humanizer : {fix.humanizerRuleType}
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
        <Wrench className="w-4 h-4 text-primary" />
        <h3 className="text-sm font-semibold">Suggestions de correction</h3>
        <span className="text-xs text-muted-foreground">
          {fixesResult.totalIssues} problème{fixesResult.totalIssues > 1 ? "s" : ""} · {fixesResult.fixes.length} suggestion{fixesResult.fixes.length > 1 ? "s" : ""}
        </span>
        <button
          type="button"
          onClick={toggleExpandAll}
          className="ml-auto flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors"
          aria-label={expandLabel}
        >
          {expandAll === true ? <ChevronsUpDown className="w-3 h-3" /> : <ChevronsDownUp className="w-3 h-3" />}
          {expandLabel}
        </button>
      </div>

      {/* Score estimate bar */}
      <div className="flex items-center gap-3 p-2.5 rounded-md bg-background/50 border border-border">
        <div className="text-center shrink-0">
          <div className="text-lg font-bold text-destructive">{fixesResult.currentScore}%</div>
          <div className="text-[10px] text-muted-foreground">Actuel</div>
        </div>
        <ArrowDown className="w-4 h-4 text-muted-foreground shrink-0" />
        <div className="text-center shrink-0">
          <div className="text-lg font-bold text-success">{fixesResult.estimatedScoreAfter}%</div>
          <div className="text-[10px] text-muted-foreground">Estimé après fixes</div>
        </div>
        <div className="flex-1 min-w-0">
          <div className="h-2 bg-secondary rounded-full overflow-hidden">
            <div
              className="h-full bg-destructive rounded-full transition-all duration-500"
              style={{ width: `${fixesResult.currentScore}%` }}
            />
          </div>
        </div>
        <span className="text-xs font-medium text-success shrink-0">
          -{reduction} pts
        </span>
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