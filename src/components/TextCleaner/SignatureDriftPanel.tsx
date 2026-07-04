import React, { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  analyzeDriftAgainstLatest,
  type SignatureDriftResult,
  type DriftExplanation,
  type FingerprintValues,
} from "@/lib/signatureDrift";
import { TrendingUp, ArrowUp, ArrowDown, Activity, Database } from "lucide-react";

// ── Props ──────────────────────────────────────────────────────────────

interface SignatureDriftPanelProps {
  currentFingerprint: FingerprintValues | null;
}

// ── Helpers ────────────────────────────────────────────────────────────

function driftScoreColor(score: number): string {
  if (score < 20) return "text-success";
  if (score <= 50) return "text-amber-500";
  return "text-red-500";
}

function driftScoreRing(score: number): string {
  if (score < 20) return "bg-success/10 ring-success/20 border-success/30";
  if (score <= 50) return "bg-amber-500/10 ring-amber-500/20 border-amber-500/30";
  return "bg-red-500/10 ring-red-500/20 border-red-500/30";
}

function magnitudeLabel(mag: DriftExplanation["magnitude"]): string {
  if (mag === "low") return "Faible";
  if (mag === "medium") return "Modéré";
  return "Fort";
}

function magnitudeVariant(mag: DriftExplanation["magnitude"]): "signal" | "ambre" | "destructive" {
  if (mag === "low") return "signal";
  if (mag === "medium") return "ambre";
  return "destructive";
}

// ── Component ──────────────────────────────────────────────────────────

export const SignatureDriftPanel: React.FC<SignatureDriftPanelProps> = ({
  currentFingerprint,
}) => {
  const [result, setResult] = useState<SignatureDriftResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [noReference, setNoReference] = useState(false);

  const handleAnalyze = useCallback(async () => {
    if (!currentFingerprint) return;
    setLoading(true);
    setNoReference(false);
    try {
      const r = await analyzeDriftAgainstLatest(currentFingerprint);
      if (r === null) {
        setNoReference(true);
        setResult(null);
      } else {
        setResult(r);
        setNoReference(false);
      }
    } finally {
      setLoading(false);
    }
  }, [currentFingerprint]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center gap-2">
        <div className="p-2 rounded-xl bg-ambre/10 text-ambre">
          <TrendingUp className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-lg font-semibold text-foreground">
            Dérive de signature
          </h3>
          <p className="text-xs text-muted-foreground">
            Comparez votre empreinte stylistique actuelle avec la référence enregistrée
          </p>
        </div>
      </div>

      {/* Empty: no fingerprint */}
      {!currentFingerprint && (
        <div className="p-4 rounded-lg border border-border bg-card/80 text-sm text-muted-foreground text-center">
          Analysez un texte pour obtenir votre empreinte
        </div>
      )}

      {/* Analyze button */}
      {currentFingerprint && !result && !noReference && !loading && (
        <div className="flex justify-center">
          <Button
            onClick={handleAnalyze}
            size="lg"
            className="font-machine"
          >
            <Activity className="w-4 h-4" />
            Analyser la dérive
          </Button>
        </div>
      )}

      {/* Loading skeleton */}
      {loading && (
        <div className="p-6 rounded-lg border border-border bg-card/80 animate-pulse space-y-4">
          <div className="h-4 w-48 bg-muted rounded mx-auto" />
          <div className="h-24 w-24 bg-muted rounded-full mx-auto" />
          <div className="h-3 w-full bg-muted rounded" />
          <div className="h-3 w-3/4 bg-muted rounded" />
        </div>
      )}

      {/* No reference in DB */}
      {noReference && (
        <div className="p-4 rounded-lg border border-amber-500/30 bg-amber-500/5 text-sm text-muted-foreground text-center space-y-2">
          <Database className="w-6 h-6 text-amber-500 mx-auto" />
          <p>Enregistrez une empreinte comme référence pour suivre votre dérive</p>
        </div>
      )}

      {/* Results */}
      {result && (
        <div className="animate-fade-in space-y-4">
          {/* No drift message */}
          {!result.hasDrift && (
            <div className="p-4 rounded-lg border border-border bg-card/80 text-sm text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-success/10 ring-2 ring-success/20 flex items-center justify-center mx-auto">
                <TrendingUp className="w-6 h-6 text-success" />
              </div>
              <p className="text-foreground">Votre style est stable — aucune dérive significative</p>
            </div>
          )}

          {/* Drift score */}
          {result.hasDrift && (
            <div
              className={cn(
                "p-6 rounded-xl border bg-card/80 ring-2 text-center",
                driftScoreRing(result.overallDriftScore),
              )}
            >
              <p className="text-xs text-muted-foreground font-machine uppercase tracking-wider mb-1">
                Score de dérive global
              </p>
              <p
                className={cn(
                  "text-5xl font-bold font-machine",
                  driftScoreColor(result.overallDriftScore),
                )}
              >
                {result.overallDriftScore}
              </p>
              <p className="text-sm text-muted-foreground mt-2">
                {result.overallDriftScore < 20
                  ? "Style stable"
                  : result.overallDriftScore <= 50
                    ? "Dérive modérée"
                    : "Dérive significative"}
              </p>
            </div>
          )}

          {/* Summary */}
          {result.hasDrift && (
            <div className="p-4 rounded-lg border border-border bg-card/80">
              <p className="text-sm text-muted-foreground">{result.summary}</p>
            </div>
          )}

          {/* Explanation cards */}
          {result.explanations.map((exp, i) => (
            <div
              key={i}
              className="rounded-lg border border-border bg-card/80 p-4 space-y-2"
            >
              <div className="flex items-center gap-2 flex-wrap">
                {exp.direction === "up" ? (
                  <ArrowUp className="w-4 h-4 text-amber-500" />
                ) : (
                  <ArrowDown className="w-4 h-4 text-signal" />
                )}
                <span className="font-machine text-sm font-medium text-foreground">
                  {exp.label}
                </span>
                <Badge variant={magnitudeVariant(exp.magnitude)} className="text-xs font-machine">
                  {magnitudeLabel(exp.magnitude)}
                </Badge>
                <span className="text-xs text-muted-foreground font-machine ml-auto">
                  +{exp.changePercent}%
                </span>
              </div>
              <p className="text-sm text-foreground">{exp.explanation}</p>
              <p className="text-xs text-muted-foreground pl-6">{exp.suggestion}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};