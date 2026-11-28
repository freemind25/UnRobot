import React, { useState, useCallback, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { analyzeWritingPatterns, type CoachReport, type CoachSuggestion } from "@/lib/writingCoach";
import { cn } from "@/lib/utils";
import {
  PenLine,
  Copy,
  Repeat,
  Shuffle,
  Activity,
  Mic,
  LayoutGrid,
  Link2,
  CheckCircle2,
  AlertTriangle,
  Info,
  Sparkles,
} from "lucide-react";

// ── Props ────────────────────────────────────────────────────────────

interface WritingCoachPanelProps {
  text: string;
  referenceFingerprint?: {
    sentenceLength: number;
    vocabularyDensity: number;
    connectorRate: number;
    repetitionRate: number;
    complexity: number;
    personalMarkers: number;
  } | null;
}

// ── Constants ────────────────────────────────────────────────────────

const SEVERITY_ORDER: Record<CoachSuggestion["severity"], number> = {
  recommendation: 0,
  suggestion: 1,
  info: 2,
};

const SEVERITY_CONFIG: Record<CoachSuggestion["severity"], {
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
  icon: React.ElementType;
  badgeVariant: "destructive" | "ambre" | "signal";
}> = {
  recommendation: {
    label: "Recommandation",
    color: "text-destructive",
    bgColor: "bg-destructive/5",
    borderColor: "border-destructive/20",
    icon: AlertTriangle,
    badgeVariant: "destructive",
  },
  suggestion: {
    label: "Suggestion",
    color: "text-ambre",
    bgColor: "bg-ambre/5",
    borderColor: "border-ambre/20",
    icon: Sparkles,
    badgeVariant: "ambre",
  },
  info: {
    label: "Info",
    color: "text-signal",
    bgColor: "bg-signal/5",
    borderColor: "border-signal/20",
    icon: Info,
    badgeVariant: "signal",
  },
};

const CATEGORY_ICONS: Record<CoachSuggestion["category"], React.ElementType> = {
  connectors: Link2,
  repetition: Repeat,
  rhythm: Activity,
  voice: Mic,
  structure: LayoutGrid,
  diversity: Shuffle,
};

const CATEGORY_LABELS: Record<CoachSuggestion["category"], string> = {
  connectors: "Connecteurs",
  repetition: "Répétition",
  rhythm: "Rythme",
  voice: "Voix",
  structure: "Structure",
  diversity: "Diversité",
};

// ── Score ring component ─────────────────────────────────────────────

function ScoreRing({ score }: { score: number }) {
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  const color =
    score >= 80
      ? "text-success stroke-success"
      : score >= 60
        ? "text-ambre stroke-ambre"
        : "text-destructive stroke-destructive";

  const label =
    score >= 80
      ? "Style naturel"
      : score >= 60
        ? "Quelques ajustements"
        : "Style suspect";

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative w-28 h-28">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            className="stroke-muted/30"
            strokeWidth="6"
          />
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            className={cn("transition-all duration-700 ease-out", color)}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={cn("text-2xl font-bold font-machine tabular-nums", color)}>
            {score}
          </span>
        </div>
      </div>
      <span className="text-xs text-muted-foreground font-human">{label}</span>
    </div>
  );
}

// ── Suggestion card ──────────────────────────────────────────────────

const SuggestionCard: React.FC<{ suggestion: CoachSuggestion }> = ({ suggestion }) => {
  const config = SEVERITY_CONFIG[suggestion.severity];
  const CategoryIcon = CATEGORY_ICONS[suggestion.category];
  const SeverityIcon = config.icon;

  const handleCopyAlternative = useCallback((alt: string) => {
    navigator.clipboard.writeText(alt).catch(() => {});
  }, []);

  return (
    <div
      className={cn(
        "rounded-xl border bg-card/80 p-4 transition-colors duration-200",
        config.borderColor,
        "hover:bg-card",
      )}
    >
      {/* Header */}
      <div className="flex items-start gap-3 mb-2">
        <div className={cn("rounded-lg p-1.5 shrink-0", config.bgColor)}>
          <CategoryIcon className={cn("w-4 h-4", config.color)} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="text-sm font-medium font-machine text-foreground">
              {suggestion.title}
            </h4>
            <Badge variant={config.badgeVariant} className="text-[10px] px-1.5 py-0">
              {config.label}
            </Badge>
            <Badge variant="outline" className="text-[10px] px-1.5 py-0">
              {CATEGORY_LABELS[suggestion.category]}
            </Badge>
            {suggestion.impact && (
              <span
                className={cn(
                  "text-[10px] font-medium",
                  suggestion.impact === "high"
                    ? "text-destructive"
                    : suggestion.impact === "medium"
                      ? "text-ambre"
                      : "text-muted-foreground",
                )}
              >
                {suggestion.impact === "high"
                  ? "Impact fort"
                  : suggestion.impact === "medium"
                    ? "Impact moyen"
                    : "Impact faible"}
              </span>
            )}
          </div>
        </div>
        <SeverityIcon className={cn("w-4 h-4 shrink-0 mt-0.5", config.color)} />
      </div>

      {/* Description */}
      <p className="text-sm text-muted-foreground font-human leading-relaxed ml-10">
        {suggestion.description}
      </p>

      {/* Affected text block */}
      {suggestion.affectedText && (
        <div className="mt-2.5 ml-10">
          <code className="inline-block rounded-md bg-muted/60 border border-border px-3 py-1.5 text-xs font-mono text-foreground max-w-full break-all">
            {suggestion.affectedText}
          </code>
          {suggestion.frequency !== undefined && suggestion.frequency > 1 && (
            <span className="ml-2 text-xs text-muted-foreground font-machine">
              ×{suggestion.frequency}
            </span>
          )}
        </div>
      )}

      {/* Alternatives as clickable chips */}
      {suggestion.alternatives && suggestion.alternatives.length > 0 && (
        <div className="mt-3 ml-10 flex flex-wrap gap-1.5">
          {suggestion.alternatives.map((alt) => (
            <button
              key={alt}
              onClick={() => handleCopyAlternative(alt)}
              className={cn(
                "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-human transition-colors",
                "border-border bg-background/60 text-foreground",
                "hover:border-signal/40 hover:bg-signal/5 hover:text-signal",
                "active:scale-[0.97]",
              )}
              title="Cliquer pour copier"
            >
              <Copy className="w-3 h-3 opacity-50" />
              {alt}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

// ── Main panel ───────────────────────────────────────────────────────

export const WritingCoachPanel: React.FC<WritingCoachPanelProps> = ({
  text,
  referenceFingerprint,
}) => {
  const [report, setReport] = useState<CoachReport | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const handleAnalyze = useCallback(() => {
    if (!text.trim()) return;
    setIsAnalyzing(true);
    // Use requestAnimationFrame so the UI updates before the synchronous computation
    window.requestAnimationFrame(() => {
      const result = analyzeWritingPatterns(
        text,
        referenceFingerprint ?? undefined,
      );
      setReport(result);
      setIsAnalyzing(false);
    });
  }, [text, referenceFingerprint]);

  // Group & sort suggestions
  const groupedSuggestions = useMemo<Record<CoachSuggestion["severity"], CoachSuggestion[]>>(() => {
    const groups: Record<CoachSuggestion["severity"], CoachSuggestion[]> = {
      recommendation: [],
      suggestion: [],
      info: [],
    };
    if (report) {
      for (const s of report.suggestions) {
        groups[s.severity].push(s);
      }
    }
    return groups;
  }, [report]);

  const hasAnalyzed = report !== null;
  const score = report?.summary.overallScore ?? 100;

  return (
    <section className="rounded-xl border border-border bg-card/80 p-5 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <PenLine className="w-4 h-4 text-signal" />
          <h3 className="text-sm font-medium font-machine text-foreground">
            Coach d'écriture
          </h3>
        </div>
        <Button
          size="sm"
          variant="glass"
          onClick={handleAnalyze}
          disabled={!text.trim() || isAnalyzing}
        >
          <PenLine className="w-3.5 h-3.5" />
          <span className="font-machine">
            {isAnalyzing ? "Analyse…" : "Analyser mon style"}
          </span>
        </Button>
      </div>

      {/* Empty state */}
      {!hasAnalyzed && !isAnalyzing && (
        <div className="py-6 text-center">
          <PenLine className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
          <p className="text-xs text-muted-foreground font-human">
            Saisissez un texte puis cliquez sur « Analyser mon style » pour
            obtenir des suggestions d'amélioration.
          </p>
        </div>
      )}

      {/* Loading */}
      {isAnalyzing && (
        <div className="py-8 text-center">
          <div className="w-6 h-6 border-2 border-signal/30 border-t-signal rounded-full animate-spin mx-auto mb-3" />
          <p className="text-xs text-muted-foreground font-human">
            Analyse en cours…
          </p>
        </div>
      )}

      {/* Results */}
      {hasAnalyzed && !isAnalyzing && report && (
        <>
          {/* Score + summary */}
          <div className="flex flex-col sm:flex-row items-center gap-6 p-4 rounded-lg bg-background/40 border border-border">
            <ScoreRing score={score} />

            <div className="flex-1 space-y-3 w-full">
              {/* Severity badges */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted-foreground font-machine">
                  Sévérité :
                </span>
                {(["recommendation", "suggestion", "info"] as const).map((sev) => {
                  const count = report.summary.bySeverity[sev] || 0;
                  if (count === 0) return null;
                  const cfg = SEVERITY_CONFIG[sev];
                  const Icon = cfg.icon;
                  return (
                    <Badge key={sev} variant={cfg.badgeVariant} className="gap-1 text-xs">
                      <Icon className="w-3 h-3" />
                      {cfg.label} ({count})
                    </Badge>
                  );
                })}
              </div>

              {/* Category badges */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted-foreground font-machine">
                  Catégories :
                </span>
                {Object.entries(report.summary.byCategory).map(([cat, count]) => {
                  const Icon = CATEGORY_ICONS[cat as CoachSuggestion["category"]] ?? Repeat;
                  return (
                    <Badge key={cat} variant="outline" className="gap-1 text-xs">
                      <Icon className="w-3 h-3" />
                      {CATEGORY_LABELS[cat as CoachSuggestion["category"]] ?? cat} ({count})
                    </Badge>
                  );
                })}
              </div>

              {/* Total */}
              <p className="text-xs text-muted-foreground font-human">
                {report.summary.total === 0 ? (
                  <span className="flex items-center gap-1 text-success">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Aucune suggestion — votre style semble naturel !
                  </span>
                ) : (
                  `${report.summary.total} suggestion${report.summary.total > 1 ? "s" : ""} détectée${report.summary.total > 1 ? "s" : ""}`
                )}
              </p>
            </div>
          </div>

          {/* Suggestion cards by severity */}
          {report.summary.total > 0 && (
            <div className="space-y-4">
              {(["recommendation", "suggestion", "info"] as const).map((sev) => {
                const items = groupedSuggestions[sev];
                if (!items || items.length === 0) return null;
                const cfg = SEVERITY_CONFIG[sev];
                const Icon = cfg.icon;
                return (
                  <div key={sev} className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Icon className={cn("w-4 h-4", cfg.color)} />
                      <h4 className={cn("text-xs font-semibold font-machine uppercase tracking-wider", cfg.color)}>
                        {cfg.label}{items.length > 1 ? "s" : ""}
                      </h4>
                      <div className={cn("flex-1 h-px", `${cfg.color.replace('text-', 'bg-')}/20`)} />
                    </div>
                    <div className="space-y-2">
                      {items.map((s) => (
                        <SuggestionCard key={s.id} suggestion={s} />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
};