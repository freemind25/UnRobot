import React, { useState, useMemo } from "react";
import {
  getGoalProfiles,
  compareToGoal,
  type GoalProfile,
  type FingerprintBounds,
} from "@/lib/goalProfiles";
import { cn } from "@/lib/utils";
import { Target, Check, ArrowUp, ArrowDown, Lightbulb } from "lucide-react";

// ── Types ────────────────────────────────────────────────────────────

interface GoalProfilesPanelProps {
  currentFingerprint: {
    sentenceLength: number;
    vocabularyDensity: number;
    connectorRate: number;
    repetitionRate: number;
    complexity: number;
    personalMarkers: number;
  } | null;
}

// ── Dimension labels (French) ────────────────────────────────────────

const DIM_LABELS: Record<keyof FingerprintBounds, { name: string; format: (v: number) => string }> = {
  sentenceLength:    { name: "Longueur de phrase",    format: (v) => `${v.toFixed(1)} mots` },
  vocabularyDensity: { name: "Densité lexicale",      format: (v) => `${(v * 100).toFixed(1)}%` },
  connectorRate:     { name: "Taux de connecteurs",   format: (v) => `${(v * 100).toFixed(1)}%` },
  repetitionRate:    { name: "Taux de répétition",    format: (v) => `${(v * 100).toFixed(1)}%` },
  complexity:        { name: "Complexité lexicale",   format: (v) => `${v.toFixed(1)}` },
  personalMarkers:   { name: "Marqueurs personnels",  format: (v) => `${(v * 100).toFixed(1)}%` },
};

// ── Helpers ──────────────────────────────────────────────────────────

function matchColor(score: number): string {
  if (score >= 70) return "text-success";
  if (score >= 40) return "text-ambre";
  return "text-destructive";
}

function matchBarColor(score: number): string {
  if (score >= 70) return "bg-success";
  if (score >= 40) return "bg-ambre";
  return "bg-destructive";
}

function statusIcon(status: "within_range" | "above" | "below") {
  if (status === "within_range") return <Check className="w-3.5 h-3.5 text-success" />;
  if (status === "above") return <ArrowUp className="w-3.5 h-3.5 text-ambre" />;
  return <ArrowDown className="w-3.5 h-3.5 text-ambre" />;
}

function formatRange([min, max]: [number, number], dim: keyof FingerprintBounds): string {
  return `${DIM_LABELS[dim].format(min)} – ${DIM_LABELS[dim].format(max)}`;
}

// ── Profile Card ─────────────────────────────────────────────────────

const ProfileCard: React.FC<{
  profile: GoalProfile;
  selected: boolean;
  onClick: () => void;
}> = ({ profile, selected, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={cn(
      "shrink-0 w-40 rounded-xl border p-3 text-left transition-all duration-200",
      "hover:border-signal/40 hover:bg-signal/5",
      selected
        ? "border-signal/40 bg-signal/5 ring-1 ring-signal/20"
        : "border-border bg-card/80",
    )}
  >
    <span
      className={cn(
        "block text-sm font-medium font-machine mb-1",
        selected ? "text-signal" : "text-foreground",
      )}
    >
      {profile.label}
    </span>
    <span className="block text-[11px] leading-snug text-muted-foreground font-human line-clamp-2">
      {profile.description}
    </span>
  </button>
);

// ── Main Panel ───────────────────────────────────────────────────────

export const GoalProfilesPanel: React.FC<GoalProfilesPanelProps> = ({
  currentFingerprint,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const profiles = useMemo(() => getGoalProfiles(), []);

  const selectedProfile = useMemo(
    () => (selectedId ? profiles.find((p) => p.id === selectedId) ?? null : null),
    [selectedId, profiles],
  );

  const comparison = useMemo(() => {
    if (!selectedProfile || !currentFingerprint) return null;
    return compareToGoal(currentFingerprint, selectedProfile);
  }, [selectedProfile, currentFingerprint]);

  // ─ Empty: no fingerprint ─
  if (!currentFingerprint) {
    return (
      <section className="rounded-xl border border-border bg-card/80 p-5">
        <div className="flex items-center gap-2 mb-3">
          <Target className="w-4 h-4 text-signal" />
          <h3 className="text-sm font-medium font-machine text-foreground">Profils cibles</h3>
        </div>
        <div className="py-6 text-center">
          <Target className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
          <p className="text-xs text-muted-foreground font-human italic">
            Analysez un texte pour voir votre empreinte stylistique
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-border bg-card/80 p-5 space-y-4">
      {/* Header */}
      <div className="flex items-center gap-2">
        <Target className="w-4 h-4 text-signal" />
        <h3 className="text-sm font-medium font-machine text-foreground">Profils cibles</h3>
      </div>

      {/* Profile selector — horizontal scroll */}
      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
        {profiles.map((p) => (
          <ProfileCard
            key={p.id}
            profile={p}
            selected={selectedId === p.id}
            onClick={() => setSelectedId(selectedId === p.id ? null : p.id)}
          />
        ))}
      </div>

      {/* No profile selected */}
      {!selectedProfile && (
        <p className="text-xs text-muted-foreground font-human italic text-center py-3">
          Sélectionnez un profil cible pour comparer
        </p>
      )}

      {/* Comparison results */}
      {comparison && (
        <>
          {/* Overall score */}
          <div className="flex items-center gap-4 p-4 rounded-lg bg-background/40 border border-border">
            <div className="flex flex-col items-center">
              <span
                className={cn(
                  "text-3xl font-bold font-machine tabular-nums",
                  matchColor(comparison.overallMatch),
                )}
              >
                {comparison.overallMatch.toFixed(0)}
              </span>
              <span className="text-[10px] text-muted-foreground font-machine mt-0.5">
                / 100
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium font-machine text-foreground">
                {comparison.profile.label}
              </p>
              <p className="text-xs text-muted-foreground font-human italic">
                {comparison.profile.description}
              </p>
            </div>
          </div>

          {/* Dimension rows */}
          <div className="space-y-2">
            {comparison.dimensions.map((d) => (
              <div
                key={d.dimension}
                className="flex items-center gap-3 rounded-lg border border-border bg-background/40 px-3 py-2"
              >
                <div className="flex items-center gap-1.5 w-5 shrink-0">
                  {statusIcon(d.status)}
                </div>
                <span className="text-xs font-machine text-foreground w-32 shrink-0 truncate">
                  {DIM_LABELS[d.dimension].name}
                </span>
                <span className="text-xs font-mono text-muted-foreground w-20 shrink-0 text-right tabular-nums">
                  {DIM_LABELS[d.dimension].format(d.current)}
                </span>
                <span className="text-xs text-muted-foreground w-28 shrink-0 text-center tabular-nums">
                  {formatRange(d.targetRange, d.dimension)}
                </span>
                <div className="flex-1 h-1.5 rounded-full bg-muted/40 overflow-hidden">
                  <div
                    className={cn("h-full rounded-full transition-all duration-500", matchBarColor(d.match))}
                    style={{ width: `${Math.min(100, d.match)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Recommendations */}
          {comparison.recommendations.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-ambre" />
                <h4 className="text-xs font-semibold font-machine uppercase tracking-wider text-ambre">
                  Recommandations
                </h4>
                <div className="flex-1 h-px bg-ambre/20" />
              </div>
              {comparison.recommendations.map((rec, i) => (
                <p
                  key={i}
                  className="text-xs text-muted-foreground font-human leading-relaxed pl-6"
                >
                  {rec}
                </p>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
};