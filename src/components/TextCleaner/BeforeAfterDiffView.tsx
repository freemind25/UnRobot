import React, { useMemo } from "react";
import { compareBeforeAfter } from "@/lib/diffEngine";

interface BeforeAfterDiffViewProps {
  original: string;
  humanized: string;
  className?: string;
}

const Badge: React.FC<{ label: string; value: string; color: string }> = ({
  label,
  value,
  color,
}) => (
  <span
    className={`inline-flex items-center gap-1.5 text-[10px] px-2 py-0.5 rounded-full border ${color}`}
  >
    <span className="opacity-70">{label}</span>
    <span className="font-semibold">{value}</span>
  </span>
);

export const BeforeAfterDiffView: React.FC<BeforeAfterDiffViewProps> = ({
  original,
  humanized,
  className = "",
}) => {
  const comparison = useMemo(
    () => compareBeforeAfter(original, humanized),
    [original, humanized],
  );

  const { stats, stylePreservation, diffs } = comparison;

  return (
    <div
      className={`rounded-lg border border-border bg-card/50 p-4 space-y-3 animate-fade-in ${className}`}
    >
      {/* Stats bar */}
      <div className="flex flex-wrap items-center gap-2 text-[11px] font-machine">
        <span className="text-muted-foreground">Mots modifiés :</span>
        <span className="font-semibold" style={{ color: "var(--color-signal)" }}>
          {stats.wordsModified}
        </span>
        <span className="text-muted-foreground ml-2">Phrases touchées :</span>
        <span className="font-semibold" style={{ color: "var(--color-signal)" }}>
          {stats.sentencesTouched} / {stats.totalSentences}
        </span>
        <span className="text-muted-foreground ml-2">Modification :</span>
        <span className="font-semibold" style={{ color: "var(--color-human)" }}>
          {stats.modificationPercent}%
        </span>
      </div>

      {/* Diff text */}
      <div className="text-sm leading-relaxed font-human max-h-64 overflow-y-auto rounded border border-border/60 p-3 bg-background/50">
        {diffs.map((seg, i) => {
          if (seg.type === "equal") {
            return <span key={i} className="text-foreground">{seg.original}</span>;
          }
          if (seg.type === "insert") {
            return (
              <span key={i} className="text-green-600 dark:text-green-400 bg-green-500/10 rounded-sm px-0.5">
                {seg.replacement}
              </span>
            );
          }
          if (seg.type === "delete") {
            return (
              <span key={i} className="text-red-500 dark:text-red-400 bg-red-500/10 line-through rounded-sm px-0.5">
                {seg.original}
              </span>
            );
          }
          // replace
          return (
            <span key={i}>
              <span className="text-red-500 dark:text-red-400 bg-red-500/10 line-through rounded-sm px-0.5">
                {seg.original}
              </span>
              <span className="text-muted-foreground/50 mx-px">→</span>
              <span className="text-green-600 dark:text-green-400 bg-green-500/10 rounded-sm px-0.5">
                {seg.replacement}
              </span>
            </span>
          );
        })}
      </div>

      {/* Style preservation badges */}
      <div className="flex flex-wrap items-center gap-2">
        <Badge
          label="Vocabulaire"
          value={`${stylePreservation.vocabularyBefore}% → ${stylePreservation.vocabularyAfter}%`}
          color="border-border bg-card/50 text-foreground"
        />
        <Badge
          label="Intention"
          value={`${Math.round(stylePreservation.intentPreservation * 100)}%`}
          color="border-green-500/30 bg-green-500/10 text-green-700 dark:text-green-400"
        />
        <Badge
          label="Sens"
          value={`${Math.round(stylePreservation.meaningPreservation * 100)}%`}
          color="border-green-500/30 bg-green-500/10 text-green-700 dark:text-green-400"
        />
      </div>
    </div>
  );
};