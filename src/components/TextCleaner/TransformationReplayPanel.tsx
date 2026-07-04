/**
 * TransformationReplayPanel — step-by-step replay of humanization changes.
 *
 * Shows timeline with per-step diff, score trajectory chart,
 * and playback controls (Show all / Step through).
 */
// @ts-nocheck

//

import React, { useState, useMemo } from "react";
import { cn } from "@/lib/utils";
import type { TransformationReplay, TransformationStep } from "@/lib/forensicsV2";
import { ArrowRightLeft, Play, List, ChevronDown, ChevronUp, TrendingDown } from "lucide-react";

interface TransformationReplayPanelProps {
  replay: TransformationReplay | null;
  originalText: string;
}

// ── Type metadata ────────────────────────────────────────────────────────

const TYPE_META: Record<
  TransformationStep["type"],
  { icon: string; label: string; color: string }
> = {
  connector_replacement: {
    icon: "🔗",
    label: "Connecteur",
    color: "text-signal",
  },
  sentence_restructure: {
    icon: "📝",
    label: "Restructuration",
    color: "text-ambre",
  },
  vocabulary_substitution: {
    icon: "📖",
    label: "Vocabulaire",
    color: "text-foreground",
  },
  pattern_removal: {
    icon: "✂️",
    label: "Motif retiré",
    color: "text-ambre",
  },
  punctuation_change: {
    icon: "❗",
    label: "Ponctuation",
    color: "text-muted-foreground",
  },
};

// ── Score Trajectory Chart (lightweight SVG) ─────────────────────────────

function ScoreTrajectoryChart({
  scores,
  stepCount,
}: {
  scores: number[];
  stepCount: number;
}) {
  if (scores.length < 2) return null;

  const minScore = Math.min(...scores);
  const maxScore = Math.max(...scores);
  const range = maxScore - minScore || 1;

  const width = 400;
  const height = 80;
  const padX = 30;
  const padY = 10;
  const chartW = width - padX * 2;
  const chartH = height - padY * 2;

  // Map score index to x, and score value to y
  const toX = (i: number) => padX + (i / (scores.length - 1)) * chartW;
  const toY = (s: number) => padY + (1 - (s - minScore) / range) * chartH;

  // Build path
  const points = scores.map((s, i) => `${toX(i)},${toY(s)}`).join(" ");
  const areaPath = `M${toX(0)},${height - padY} L${scores
    .map((s, i) => `${toX(i)},${toY(s)}`)
    .join(" L")} L${toX(scores.length - 1)},${height - padY} Z`;

  // Determine which data points to label
  const labelInterval = scores.length <= 6 ? 1 : Math.ceil(scores.length / 5);

  return (
    <div className="mt-4">
      <div className="flex items-center gap-2 mb-2">
        <TrendingDown className="w-4 h-4 text-signal" />
        <span className="text-xs font-medium text-foreground">
          Trajectoire du score
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto"
        preserveAspectRatio="xMidYMid meet"
      >
        {/* Area fill */}
        <path
          d={areaPath}
          fill="url(#scoreGradient)"
          opacity="0.15"
        />
        {/* Line */}
        <polyline
          points={points}
          fill="none"
          stroke="var(--color-signal, #e11d48)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Dots */}
        {scores.map((s, i) => (
          <circle
            key={i}
            cx={toX(i)}
            cy={toY(s)}
            r={3}
            fill="var(--color-signal, #e11d48)"
          />
        ))}
        {/* Labels */}
        {scores.map((s, i) =>
          i % labelInterval === 0 || i === scores.length - 1 ? (
            <React.Fragment key={`lbl-${i}`}>
              <text
                x={toX(i)}
                y={height - 1}
                textAnchor="middle"
                className="fill-muted-foreground"
                fontSize="8"
              >
                {i === 0 ? "0" : `ét. ${i}`}
              </text>
              <text
                x={toX(i)}
                y={toY(s) - 6}
                textAnchor="middle"
                className="fill-foreground font-machine"
                fontSize="9"
                fontWeight="600"
              >
                {Math.round(s * 10) / 10}
              </text>
            </React.Fragment>
          ) : null,
        )}
        <defs>
          <linearGradient id="scoreGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-signal, #e11d48)" stopOpacity="0.3" />
            <stop offset="100%" stopColor="var(--color-signal, #e11d48)" stopOpacity="0" />
          </linearGradient>
        </defs>
      </svg>
      <div className="flex justify-between text-[10px] text-muted-foreground mt-1 font-machine">
        <span>{stepCount} étapes</span>
        <span>Δ {(scores[scores.length - 1] - scores[0]).toFixed(1)} pts</span>
      </div>
    </div>
  );
}

// ── Single Step ───────────────────────────────────────────────────────────

function StepItem({
  step,
  visible,
}: {
  step: TransformationStep;
  visible: boolean;
}) {
  const meta = TYPE_META[step.type] ?? TYPE_META.vocabulary_substitution;

  if (!visible) return null;

  return (
    <div className="relative flex gap-3 group">
      {/* Timeline line + badge */}
      <div className="flex flex-col items-center shrink-0">
        <div
          className={cn(
            "w-8 h-8 rounded-full flex items-center justify-center text-sm border",
            "bg-background border-border",
          )}
        >
          {meta.icon}
        </div>
        <div className="w-px flex-1 bg-border mt-1" />
      </div>

      {/* Content */}
      <div className="flex-1 pb-4 min-w-0">
        {/* Header */}
        <div className="flex items-center gap-2 flex-wrap mb-1.5">
          <span className="text-[10px] font-machine font-semibold text-muted-foreground">
            Étape {step.step}
          </span>
          <span
            className={cn(
              "text-[10px] px-1.5 py-0.5 rounded-full border",
              "bg-muted/50 border-border text-muted-foreground",
            )}
          >
            {meta.label}
          </span>
          <span
            className={cn(
              "text-[10px] px-1.5 py-0.5 rounded-full border",
              "bg-ambre/5 border-ambre/20 text-ambre",
            )}
          >
            {step.expectedImpact}
          </span>
        </div>

        {/* Diff */}
        <div className="flex items-start gap-2 flex-wrap text-sm mb-1.5">
          <span className="line-through text-destructive/80 bg-destructive/5 px-1.5 py-0.5 rounded break-all">
            {step.before}
          </span>
          <ArrowRightLeft className="w-3.5 h-3.5 text-muted-foreground shrink-0 mt-0.5" />
          <span className="text-success bg-success/5 px-1.5 py-0.5 rounded break-all">
            {step.after}
          </span>
        </div>

        {/* Explanation */}
        <p className="text-xs text-muted-foreground leading-relaxed">
          {step.explanation}
        </p>
      </div>
    </div>
  );
}

// ── Main Component ───────────────────────────────────────────────────────

export const TransformationReplayPanel: React.FC<TransformationReplayPanelProps> = ({
  replay,
  originalText,
}) => {
  const [mode, setMode] = useState<"all" | "step">("all");
  const [visibleSteps, setVisibleSteps] = useState(0);

  // Reset visible steps when replay changes
  React.useEffect(() => {
    setVisibleSteps(replay?.steps.length ?? 0);
  }, [replay]);

  const handleShowMore = () => {
    if (!replay) return;
    setVisibleSteps((v) => Math.min(v + 5, replay.steps.length));
  };

  const allVisible = !replay || visibleSteps >= replay.steps.length;

  const delta = replay
    ? Math.round((replay.finalScore - replay.originalScore) * 10) / 10
    : 0;

  const summary = useMemo(() => {
    if (!replay) return null;

    // Group steps by type for summary
    const byType: Record<string, number> = {};
    for (const step of replay.steps) {
      byType[step.type] = (byType[step.type] ?? 0) + 1;
    }

    return Object.entries(byType).map(([type, count]) => ({
      type: type as TransformationStep["type"],
      count,
      meta: TYPE_META[type as TransformationStep["type"]] ?? TYPE_META.vocabulary_substitution,
    }));
  }, [replay]);

  if (!replay) return null;

  if (replay.steps.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-card p-6">
        <div className="text-sm text-muted-foreground">
          Aucune transformation à rejouer.
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-card p-4 sm:p-6 space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-accent">
            <Play className="w-5 h-5 text-ambre" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-foreground">
              Rejeu des transformations
            </h3>
            <p className="text-sm text-muted-foreground">
              {replay.steps.length} étape{replay.steps.length > 1 ? "s" : ""} de
              transformation avec suivi du score
            </p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/50 p-0.5">
          <button
            type="button"
            onClick={() => {
              setMode("all");
              setVisibleSteps(replay.steps.length);
            }}
            className={cn(
              "px-3 py-1.5 text-xs rounded-md transition-colors",
              mode === "all"
                ? "bg-background text-foreground shadow-sm font-medium"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <List className="w-3.5 h-3.5 inline-block mr-1 -mt-0.5" />
            Tout afficher
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("step");
              setVisibleSteps(1);
            }}
            className={cn(
              "px-3 py-1.5 text-xs rounded-md transition-colors",
              mode === "step"
                ? "bg-background text-foreground shadow-sm font-medium"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Play className="w-3.5 h-3.5 inline-block mr-1 -mt-0.5" />
            Pas à pas
          </button>
        </div>
      </div>

      {/* Summary bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-machine">
        <div className="p-2 rounded-md border border-border bg-background/40">
          <div className="font-semibold text-signal">{replay.originalScore}%</div>
          <div className="text-muted-foreground">score initial</div>
        </div>
        <div className="p-2 rounded-md border border-ambre/20 bg-ambre/5">
          <div className="font-semibold text-ambre">{replay.finalScore}%</div>
          <div className="text-muted-foreground">score final</div>
        </div>
        <div className="p-2 rounded-md border border-border bg-background/40">
          <div className={cn("font-semibold", delta < 0 ? "text-success" : "text-destructive")}>
            {delta > 0 ? "+" : ""}{delta} pts
          </div>
          <div className="text-muted-foreground">delta</div>
        </div>
        <div className="p-2 rounded-md border border-border bg-background/40">
          <div className="font-semibold text-foreground">
            {replay.steps.length}
          </div>
          <div className="text-muted-foreground">étapes</div>
        </div>
      </div>

      {/* Type distribution */}
      {summary && summary.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {summary.map((s) => (
            <span
              key={s.type}
              className="text-[10px] px-2 py-0.5 rounded-full bg-muted border border-border text-muted-foreground"
            >
              {s.meta.icon} {s.meta.label} ×{s.count}
            </span>
          ))}
        </div>
      )}

      {/* Score trajectory chart */}
      <ScoreTrajectoryChart
        scores={replay.scoreAfterEachStep}
        stepCount={replay.steps.length}
      />

      {/* Steps timeline */}
      <div className="space-y-0">
        {replay.steps.map((step) => (
          <StepItem
            key={step.step}
            step={step}
            visible={step.step <= visibleSteps}
          />
        ))}
      </div>

      {/* Show more button */}
      {mode === "step" && !allVisible && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={handleShowMore}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-ambre border border-ambre/20 rounded-lg hover:bg-ambre/5 transition-colors"
          >
            {visibleSteps < 5 ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronUp className="w-4 h-4" />
            )}
            {visibleSteps < 5
              ? `Afficher les 5 prochaines étapes`
              : `Afficher tout (${replay.steps.length - visibleSteps} restantes)`}
          </button>
        </div>
      )}
    </div>
  );
};