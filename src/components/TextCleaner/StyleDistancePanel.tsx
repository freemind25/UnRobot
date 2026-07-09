import React, { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  compareTexts,
  type StyleDistanceResult,
  type StyleVector,
} from "@/lib/styleDistance";
import { GitCompareArrows, BarChart3 } from "lucide-react";

// ── Types ──────────────────────────────────────────────────────────────

interface StyleDistancePanelProps {
  onText1Change?: (text: string) => void;
  onText2Change?: (text: string) => void;
  initialText1?: string;
  initialText2?: string;
}

// ── Helpers ────────────────────────────────────────────────────────────

/** Retourne la classe de couleur Tailwind selon le score de distance */
function distanceColor(d: number): string {
  if (d < 15) return "text-success";
  if (d < 30) return "text-amber-500";
  if (d < 50) return "text-orange-500";
  return "text-red-500";
}

/** Retourne la classe de fond pour l'anneau du score */
function distanceRingBg(d: number): string {
  if (d < 15) return "bg-success/10 ring-success/20";
  if (d < 30) return "bg-amber-500/10 ring-amber-500/20";
  if (d < 50) return "bg-orange-500/10 ring-orange-500/20";
  return "bg-red-500/10 ring-red-500/20";
}

/** Barre de delta — couleur selon l'ampleur */
function deltaBarColor(delta: number): string {
  if (delta < 0.1) return "bg-success";
  if (delta < 0.25) return "bg-amber-500";
  if (delta < 0.4) return "bg-orange-500";
  return "bg-red-500";
}

// ── Composant ──────────────────────────────────────────────────────────

export const StyleDistancePanel: React.FC<StyleDistancePanelProps> = ({
  onText1Change,
  onText2Change,
  initialText1 = "",
  initialText2 = "",
}) => {
  const [text1, setText1] = useState(initialText1);
  const [text2, setText2] = useState(initialText2);
  const [result, setResult] = useState<StyleDistanceResult | null>(null);
  const [fp1, setFp1] = useState<StyleVector | null>(null);
  const [fp2, setFp2] = useState<StyleVector | null>(null);
  const [computing, setComputing] = useState(false);

  const handleCompare = useCallback(() => {
    if (!text1.trim() || !text2.trim()) return;
    setComputing(true);
    // Petit délai pour laisser le rendu se mettre à jour (loading state)
    requestAnimationFrame(() => {
      const { distance, fp1: f1, fp2: f2 } = compareTexts(text1, text2);
      setResult(distance);
      setFp1(f1);
      setFp2(f2);
      setComputing(false);
    });
  }, [text1, text2]);

  const handleText1Change = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const val = e.target.value;
      setText1(val);
      onText1Change?.(val);
      // Invalider le résultat précédent si le texte change
      setResult(null);
      setFp1(null);
      setFp2(null);
    },
    [onText1Change],
  );

  const handleText2Change = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const val = e.target.value;
      setText2(val);
      onText2Change?.(val);
      setResult(null);
      setFp1(null);
      setFp2(null);
    },
    [onText2Change],
  );

  const maxDelta = result
    ? Math.max(...result.dimensionDeltas.map((d) => d.delta), 0.001)
    : 1;

  return (
    <div className="space-y-4">
      {/* ── Header ── */}
      <div className="flex items-center gap-2">
        <div className="p-2 rounded-xl bg-signal/10 text-signal">
          <BarChart3 className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-lg font-semibold text-foreground">
            Distance de style
          </h3>
          <p className="text-xs text-muted-foreground font-human">
            Comparez les empreintes stylistiques de deux textes
          </p>
        </div>
      </div>

      {/* ── Text areas ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className="text-sm font-medium font-machine text-signal">
            Texte A
          </label>
          <Textarea
            value={text1}
            onChange={handleText1Change}
            placeholder="Collez le premier texte ici…"
            className="min-h-[140px] text-sm resize-y"
          />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium font-machine text-ambre">
            Texte B
          </label>
          <Textarea
            value={text2}
            onChange={handleText2Change}
            placeholder="Collez le second texte ici…"
            className="min-h-[140px] text-sm resize-y"
          />
        </div>
      </div>

      {/* ── Bouton comparer ── */}
      <div className="flex justify-center">
        <Button
          onClick={handleCompare}
          disabled={!text1.trim() || !text2.trim() || computing}
          size="lg"
          className="font-machine"
        >
          <GitCompareArrows className="w-4 h-4" />
          {computing ? "Analyse en cours…" : "Comparer"}
        </Button>
      </div>

      {/* ── Résultats ── */}
      {result && (
        <div className="animate-fade-in space-y-4">
          {/* Score principal */}
          <div
            className={cn(
              "p-6 rounded-xl border border-border bg-card/80 ring-2 text-center",
              distanceRingBg(result.styleDistance),
            )}
          >
            <p className="text-xs text-muted-foreground font-machine uppercase tracking-wider mb-1">
              Distance de style
            </p>
            <p
              className={cn(
                "text-5xl font-bold font-machine",
                distanceColor(result.styleDistance),
              )}
            >
              {result.styleDistance.toFixed(1)}
            </p>
            <p className="text-lg font-human text-foreground mt-2">
              {result.summary}
            </p>
          </div>

          {/* Métriques secondaires */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-4 rounded-xl border border-border bg-card/80">
              <p className="text-xs text-muted-foreground font-machine uppercase tracking-wider">
                Similarité cosinus
              </p>
              <p className="text-2xl font-bold font-machine text-signal mt-1">
                {(result.cosineSimilarity * 100).toFixed(1)}%
              </p>
              <p className="text-xs text-muted-foreground font-human mt-1">
                {result.cosineSimilarity >= 0.95
                  ? "Presque identique"
                  : result.cosineSimilarity >= 0.8
                    ? "Forte ressemblance"
                    : result.cosineSimilarity >= 0.6
                      ? "Ressemblance modérée"
                      : "Faible ressemblance"}
              </p>
            </div>
            <div className="p-4 rounded-xl border border-border bg-card/80">
              <p className="text-xs text-muted-foreground font-machine uppercase tracking-wider">
                Distance euclidienne
              </p>
              <p className="text-2xl font-bold font-machine text-ambre mt-1">
                {(result.euclideanDistance * 100).toFixed(1)}%
              </p>
              <p className="text-xs text-muted-foreground font-human mt-1">
                Normalisée sur les 6 dimensions
              </p>
            </div>
          </div>

          {/* Deltas par dimension (barres horizontales) */}
          <div className="p-4 rounded-xl border border-border bg-card/80">
            <p className="text-xs text-muted-foreground font-machine uppercase tracking-wider mb-4">
              Écarts par dimension
            </p>
            <div className="space-y-3">
              {result.dimensionDeltas.map((d) => {
                const widthPct = (d.delta / maxDelta) * 100;
                return (
                  <div key={d.dimension} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-foreground">
                        {d.dimension}
                      </span>
                      <span
                        className={cn(
                          "font-machine",
                          d.delta < 0.1
                            ? "text-success"
                            : d.delta < 0.25
                              ? "text-amber-500"
                              : d.delta < 0.4
                                ? "text-orange-500"
                                : "text-red-500",
                        )}
                      >
                        {d.description}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-muted/50 overflow-hidden">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all duration-500 ease-smooth",
                          deltaBarColor(d.delta),
                        )}
                        style={{ width: `${Math.max(widthPct, 1)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Fingerprints détaillés */}
          {fp1 && fp2 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FingerprintCard label="Texte A" fp={fp1} accent="signal" />
              <FingerprintCard label="Texte B" fp={fp2} accent="ambre" />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// ── Sous-composant : carte d'empreinte ─────────────────────────────────

interface FingerprintCardProps {
  label: string;
  fp: StyleVector;
  accent: "signal" | "ambre";
}

const FP_ROWS: { key: keyof StyleVector; label: string; format: (v: number) => string }[] = [
  { key: "sentenceLength",    label: "Mots/phrase",       format: (v) => v.toFixed(1) },
  { key: "vocabularyDensity", label: "Densité lexicale",  format: (v) => `${(v * 100).toFixed(1)}%` },
  { key: "connectorRate",     label: "Connecteurs",       format: (v) => `${(v * 100).toFixed(1)}%` },
  { key: "repetitionRate",    label: "Répétition",        format: (v) => `${(v * 100).toFixed(1)}%` },
  { key: "complexity",        label: "Complexité moy.",   format: (v) => `${v.toFixed(1)} let.` },
  { key: "personalMarkers",   label: "Marqueurs pers.",   format: (v) => `${(v * 100).toFixed(1)}%` },
];

const FingerprintCard: React.FC<FingerprintCardProps> = ({ label, fp, accent }) => (
  <div className="p-4 rounded-xl border border-border bg-card/80 space-y-2">
    <p
      className={cn(
        "text-xs font-machine uppercase tracking-wider",
        accent === "signal" ? "text-signal" : "text-ambre",
      )}
    >
      {label}
    </p>
    <div className="space-y-1.5">
      {FP_ROWS.map((row) => (
        <div key={row.key} className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">{row.label}</span>
          <span className="font-machine text-foreground">
            {row.format(fp[row.key])}
          </span>
        </div>
      ))}
    </div>
  </div>
);