/**
 * WriterFingerprintPanel — V4 Advanced Fingerprint
 *
 * Visualise les 27 métriques du fingerprint V4 sur 5 catégories
 * et permet la comparaison de deux textes (auteurship verification).
 */

import React, { useState, useMemo, useCallback } from "react";
import {
  Fingerprint,
  User,
  GitCompare,
  RotateCcw,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  HelpCircle,
  XCircle,
} from "lucide-react";
import {
  computeAdvancedFingerprint,
  compareFingerprints,
  fingerprintStability,
  type AdvancedFingerprint,
  type FingerprintComparison,
} from "@/lib/v4Fingerprint";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const CATEGORY_LABELS: Record<string, { label: string; color: string }> = {
  basic: { label: "Mesures de base", color: "text-amber-400" },
  syntax: { label: "Préférences syntaxiques", color: "text-blue-400" },
  rhythm: { label: "Profil rythmique", color: "text-green-400" },
  lexical: { label: "Signature lexicale", color: "text-violet-400" },
  stylistic: { label: "Marqueurs stylistiques", color: "text-pink-400" },
};

const FEATURE_LABELS: Record<string, string> = {
  avgSentenceLength: "Longueur moy. phrases",
  vocabularyDensity: "Densité vocabulaire",
  connectorRate: "Taux connecteurs",
  repetitionRate: "Taux répétition",
  complexity: "Complexité",
  personalMarkers: "Marqueurs personnels",
  subjectFirstRate: "Sujet en premier",
  adverbFirstRate: "Adverbe en ouverture",
  prepositionalStartRate: "Ouverture prépositionnelle",
  subordinateRate: "Taux subordonnées",
  interrogativeRate: "Taux interrogatives",
  imperativeRate: "Taux impératives",
  sentenceLengthCV: "Variation long. phrases",
  punctuationPer100Words: "Ponctuation / 100 mots",
  avgClauseCount: "Prop. moy. par phrase",
  shortSentenceRate: "Taux phrases courtes",
  longSentenceRate: "Taux phrases longues",
  hapaxLegomenaRate: "Hapax légoména",
  functionalWordRate: "Taux mots outils",
  abstractWordRate: "Taux mots abstraits",
  avgWordLength: "Longueur moy. mots",
  typeTokenRatio: "Ratio type/token",
  firstPersonRate: "Taux 1re personne",
  passiveRate: "Taux voix passive",
  nominalizationRate: "Taux nominalisations",
  hedgingRate: "Taux hedging",
  exclamationRate: "Taux exclamations",
};

const VERDICT_CONFIG: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  same_author: { label: "Même auteur", color: "text-green-400", icon: <CheckCircle2 className="w-4 h-4" /> },
  likely_same: { label: "Probablement même auteur", color: "text-green-400/70", icon: <CheckCircle2 className="w-4 h-4" /> },
  uncertain: { label: "Incertain", color: "text-amber-400", icon: <HelpCircle className="w-4 h-4" /> },
  likely_different: { label: "Probablement différent", color: "text-red-400/70", icon: <XCircle className="w-4 h-4" /> },
  different_author: { label: "Auteur différent", color: "text-red-400", icon: <XCircle className="w-4 h-4" /> },
};

const MIN_WORDS = 50;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function wordCount(text: string): number {
  return (text.match(/\b\w+\b/g) || []).length;
}

function formatPct(v: number): string {
  return `${(v * 100).toFixed(1)}%`;
}

// ---------------------------------------------------------------------------
// Sub: MetricGrid
// ---------------------------------------------------------------------------

function MetricGrid({
  label,
  values,
  color,
  comparison,
}: {
  label: string;
  values: Record<string, number>;
  color: string;
  comparison?: FingerprintComparison;
}) {
  const [expanded, setExpanded] = useState(true);
  const entries = Object.entries(values);

  return (
    <div className="rounded-lg border border-border bg-card/50 overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-2 px-3 py-2 hover:bg-secondary/50 transition-colors"
      >
        {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        <span className={`text-sm font-medium ${color}`}>{label}</span>
        <span className="text-[10px] text-muted-foreground">({entries.length} métriques)</span>
      </button>
      {expanded && (
        <div className="px-3 pb-2 space-y-0.5">
          {entries.map(([key, value]) => {
            const diff = comparison?.differences.find((d) => d.feature === key);
            return (
              <div key={key} className="flex items-center justify-between py-0.5 text-xs">
                <span className="text-muted-foreground">{FEATURE_LABELS[key] ?? key}</span>
                <div className="flex items-center gap-2">
                  <span className="text-foreground font-mono w-14 text-right">{formatPct(value)}</span>
                  {diff && (
                    <span
                      className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${
                        diff.significance === "high"
                          ? "bg-red-500/10 text-red-400"
                          : diff.significance === "medium"
                            ? "bg-amber-500/10 text-amber-400"
                            : "bg-secondary text-muted-foreground"
                      }`}
                    >
                      {diff.delta > 0 ? "+" : ""}{(diff.delta * 100).toFixed(1)}%
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub: ComparisonResult
// ---------------------------------------------------------------------------

function ComparisonResult({ comparison }: { comparison: FingerprintComparison }) {
  const verdict = VERDICT_CONFIG[comparison.verdict] ?? VERDICT_CONFIG.uncertain;
  const significantDiffs = comparison.differences.filter((d) => d.significance !== "low");

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 p-3 rounded-lg border border-border bg-card/50">
        <div className={verdict.color}>{verdict.icon}</div>
        <div>
          <div className={`text-sm font-medium ${verdict.color}`}>{verdict.label}</div>
          <div className="text-xs text-muted-foreground">
            Similarité : <strong className="text-foreground">{comparison.similarity.toFixed(1)}%</strong> — Confiance : <strong className="text-foreground">{comparison.confidence.toFixed(1)}%</strong>
          </div>
        </div>
      </div>

      {significantDiffs.length > 0 && (
        <div className="space-y-1">
          <div className="text-xs text-muted-foreground font-medium">
            Différences significatives ({significantDiffs.length})
          </div>
          {significantDiffs.map((d, i) => (
            <div key={i} className="flex items-center justify-between text-xs p-2 rounded border border-border/50">
              <span className="text-foreground">{FEATURE_LABELS[d.feature] ?? d.feature}</span>
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground font-mono">{formatPct(d.value1)}</span>
                <span className="text-foreground">→</span>
                <span className="text-muted-foreground font-mono">{formatPct(d.value2)}</span>
                <span className={`font-medium ${
                  d.significance === "high" ? "text-red-400" : "text-amber-400"
                }`}>
                  {(d.delta > 0 ? "+" : "")}{(d.delta * 100).toFixed(1)}%
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

function WriterFingerprintPanel() {
  const [textA, setTextA] = useState("");
  const [textB, setTextB] = useState("");
  const [mode, setMode] = useState<"single" | "compare">("single");

  const fpA = useMemo(() => {
    if (wordCount(textA) < MIN_WORDS) return null;
    return computeAdvancedFingerprint(textA);
  }, [textA]);

  const fpB = useMemo(() => {
    if (wordCount(textB) < MIN_WORDS) return null;
    return computeAdvancedFingerprint(textB);
  }, [textB]);

  const comparison = useMemo(() => {
    if (mode !== "compare" || !fpA || !fpB) return null;
    return compareFingerprints(fpA, fpB);
  }, [mode, fpA, fpB]);

  const stabilityA = useMemo(() => {
    if (!fpA) return null;
    return fingerprintStability(fpA, wordCount(textA));
  }, [fpA, textA]);

  const handleReset = useCallback(() => {
    setTextA("");
    setTextB("");
  }, []);

  return (
    <div className="space-y-4">
      {/* Mode toggle */}
      <div className="flex gap-1 border-b border-border pb-px">
        <button
          onClick={() => setMode("single")}
          className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition-colors border-b-2 -mb-px ${
            mode === "single" ? "border-[var(--color-signal)] text-[var(--color-signal)]" : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <Fingerprint className="w-3.5 h-3.5" />
          Analyse unique
        </button>
        <button
          onClick={() => setMode("compare")}
          className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition-colors border-b-2 -mb-px ${
            mode === "compare" ? "border-[var(--color-signal)] text-[var(--color-signal)]" : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <GitCompare className="w-3.5 h-3.5" />
          Comparaison
        </button>
      </div>

      {/* Text inputs */}
      <div className={`grid gap-3 ${mode === "compare" ? "grid-cols-2" : "grid-cols-1"}`}>
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-muted-foreground">
              <User className="w-3 h-3 inline mr-1" />
              {mode === "compare" ? "Texte A" : "Texte à analyser"}
            </label>
            <span className="text-[10px] text-muted-foreground">
              {wordCount(textA)} mots {wordCount(textA) < MIN_WORDS && `(min. ${MIN_WORDS})`}
            </span>
          </div>
          <textarea
            value={textA}
            onChange={(e) => setTextA(e.target.value)}
            placeholder="Collez un texte d'au moins 50 mots pour générer l'empreinte linguistique..."
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm min-h-[120px] resize-y"
          />
          {wordCount(textA) >= MIN_WORDS && stabilityA !== null && (
            <div className="text-[10px] text-muted-foreground">
              Fiabilité : <strong className={stabilityA >= 70 ? "text-green-400" : stabilityA >= 40 ? "text-amber-400" : "text-red-400"}>{stabilityA.toFixed(0)}%</strong>
            </div>
          )}
        </div>

        {mode === "compare" && (
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-muted-foreground">
                <User className="w-3 h-3 inline mr-1" />
                Texte B
              </label>
              <span className="text-[10px] text-muted-foreground">
                {wordCount(textB)} mots {wordCount(textB) < MIN_WORDS && `(min. ${MIN_WORDS})`}
              </span>
            </div>
            <textarea
              value={textB}
              onChange={(e) => setTextB(e.target.value)}
              placeholder="Collez un second texte pour comparer les empreintes..."
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm min-h-[120px] resize-y"
            />
          </div>
        )}
      </div>

      {/* Reset */}
      {(textA || textB) && (
        <button
          onClick={handleReset}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <RotateCcw className="w-3 h-3" />
          Réinitialiser
        </button>
      )}

      {/* Empty state */}
      {!fpA && (
        <div className="text-center py-8 text-muted-foreground">
          <Fingerprint className="w-8 h-8 mx-auto mb-2 opacity-30" />
          <p className="text-sm">Entrez un texte pour générer l'empreinte linguistique</p>
        </div>
      )}

      {/* Fingerprint display */}
      {fpA && (
        <div className="space-y-2">
          {(["basic", "syntax", "rhythm", "lexical", "stylistic"] as const).map((cat) => {
            const catValues: Record<string, number> = {};
            for (const [k, v] of Object.entries(fpA[cat])) {
              catValues[k] = v;
            }
            return (
              <MetricGrid
                key={cat}
                label={CATEGORY_LABELS[cat].label}
                values={catValues}
                color={CATEGORY_LABELS[cat].color}
                comparison={comparison ?? undefined}
              />
            );
          })}
        </div>
      )}

      {/* Comparison result */}
      {mode === "compare" && comparison && (
        <ComparisonResult comparison={comparison} />
      )}

      {/* Compare mode: show Text B fingerprint */}
      {mode === "compare" && fpB && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium text-foreground">Empreinte Texte B</h3>
          {(["basic", "syntax", "rhythm", "lexical", "stylistic"] as const).map((cat) => {
            const catValues: Record<string, number> = {};
            for (const [k, v] of Object.entries(fpB[cat])) {
              catValues[k] = v;
            }
            return (
              <MetricGrid
                key={`b-${cat}`}
                label={`${CATEGORY_LABELS[cat].label} (B)`}
                values={catValues}
                color={CATEGORY_LABELS[cat].color}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

export default WriterFingerprintPanel;