import React, { useState, useCallback, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { analyzeConsistency, type ConsistencyReport, type SectionAnalysis } from "@/lib/consistencyLab";
import type { StyleVector } from "@/lib/styleDistance";
import { FlaskConical, ChevronDown, ChevronUp, AlertTriangle, ShieldCheck, ShieldAlert, BarChart3 } from "lucide-react";

// ── Types ──────────────────────────────────────────────────────────────

interface ConsistencyLabPanelProps {
  text: string;
}

// ── Helpers ────────────────────────────────────────────────────────────

/** Compte les mots (mots alphabétiques). */
function countWords(text: string): number {
  return text
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 0 && /[a-zàâäéèêëïîôùûüÿçœæ]/i.test(w))
    .length;
}

/** Couleur du score ACI */
function aciColor(aci: number): string {
  if (aci >= 80) return "text-success";
  if (aci >= 60) return "text-amber-500";
  return "text-red-500";
}

/** Fond de l'anneau ACI */
function aciRingBg(aci: number): string {
  if (aci >= 80) return "bg-success/10 ring-success/20";
  if (aci >= 60) return "bg-amber-500/10 ring-amber-500/20";
  return "bg-red-500/10 ring-red-500/20";
}

/** Couleur selon le statut */
function statusColor(status: SectionAnalysis["status"]): string {
  if (status === "consistent") return "bg-success";
  if (status === "warning") return "bg-amber-500";
  return "bg-red-500";
}

/** Libellé du statut en français */
function statusLabel(status: SectionAnalysis["status"]): string {
  if (status === "consistent") return "Cohérent";
  if (status === "warning") return "Attention";
  return "Signalé";
}

/** Variante Badge pour le statut */
function statusBadgeVariant(status: SectionAnalysis["status"]): "signal" | "ambre" | "destructive" {
  if (status === "consistent") return "signal";
  if (status === "warning") return "ambre";
  return "destructive";
}

// ── Dimensions pour la table de comparaison ───────────────────────────

const DIMENSION_ROWS: { key: keyof StyleVector; label: string; format: (v: number) => string }[] = [
  { key: "sentenceLength",    label: "Mots/phrase",      format: (v) => v.toFixed(1) },
  { key: "vocabularyDensity", label: "Densité lexicale",  format: (v) => `${(v * 100).toFixed(1)}%` },
  { key: "connectorRate",     label: "Connecteurs",      format: (v) => `${(v * 100).toFixed(1)}%` },
  { key: "repetitionRate",    label: "Répétition",       format: (v) => `${(v * 100).toFixed(1)}%` },
  { key: "complexity",        label: "Complexité moy.",  format: (v) => `${v.toFixed(1)} let.` },
  { key: "personalMarkers",   label: "Marqueurs pers.",  format: (v) => `${(v * 100).toFixed(1)}%` },
];

// ── Sous-composant : carte de détail d'une section déviante ──────────

interface DeviatingSectionCardProps {
  section: SectionAnalysis;
  overallFingerprint: StyleVector;
  maxDistance: number;
}

const DeviatingSectionCard: React.FC<DeviatingSectionCardProps> = ({ section, overallFingerprint, maxDistance }) => {
  const [open, setOpen] = useState(false);

  // Trier les deltas par valeur absolue décroissante
  const sortedDeltas = [...section.distanceFromMean.dimensionDeltas].sort(
    (a, b) => b.delta - a.delta,
  );

  // Top 3 dimensions les plus déviantes
  const topDeltas = sortedDeltas.slice(0, 3);

  return (
    <div className="rounded-xl border border-border bg-card/80 overflow-hidden">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between p-4 hover:bg-muted/30 transition-colors text-left"
      >
        <div className="flex items-center gap-3">
          <span className={cn("w-2 h-2 rounded-full", statusColor(section.status))} />
          <span className="font-machine text-sm font-medium text-foreground">
            {section.label}
          </span>
          <span className="text-xs text-muted-foreground font-human">
            {section.wordCount} mots · {section.sentenceCount} phrases
          </span>
          {/* Top déviation en label */}
          {topDeltas.length > 0 && (
            <span className="text-xs text-muted-foreground hidden sm:inline">
              — {topDeltas[0].dimension}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={statusBadgeVariant(section.status)}>
            {section.distanceFromMean.styleDistance.toFixed(1)}
          </Badge>
          {open ? (
            <ChevronUp className="w-4 h-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="w-4 h-4 text-muted-foreground" />
          )}
        </div>
      </button>

      {open && (
        <div className="px-4 pb-4 space-y-3 animate-fade-in">
          {/* Top dimensions déviantes */}
          <div>
            <p className="text-xs text-muted-foreground font-machine uppercase tracking-wider mb-2">
              Principaux écarts
            </p>
            <div className="flex flex-wrap gap-2">
              {topDeltas.map((d) => (
                <Badge key={d.dimension} variant="outline" className="text-xs font-human">
                  {d.dimension} : {d.description}
                </Badge>
              ))}
            </div>
          </div>

          {/* Table de comparaison 6 dimensions */}
          <div className="max-h-64 overflow-y-auto">
            <p className="text-xs text-muted-foreground font-machine uppercase tracking-wider mb-2">
              Comparaison dimensionnelle
            </p>
            <table className="w-full text-xs">
              <thead>
                <tr className="text-muted-foreground">
                  <th className="text-left font-normal pb-1.5 font-human">Dimension</th>
                  <th className="text-right font-normal pb-1.5 font-machine">Section</th>
                  <th className="text-right font-normal pb-1.5 font-machine">Moyenne</th>
                  <th className="text-right font-normal pb-1.5 font-machine">Delta</th>
                  <th className="w-24 pb-1.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {DIMENSION_ROWS.map((dim) => {
                  const sectionVal = section.fingerprint[dim.key];
                  const meanVal = overallFingerprint[dim.key];
                  const delta = Math.abs(sectionVal - meanVal);
                  // Normaliser le delta pour la barre (plage variable selon la dimension)
                  const maxPossible = dim.key === "sentenceLength" ? 35
                    : dim.key === "complexity" ? 5
                    : 1;
                  const barPct = Math.min((delta / maxPossible) * 100, 100);
                  const barColor = barPct < 20 ? "bg-success"
                    : barPct < 50 ? "bg-amber-500"
                    : "bg-red-500";

                  return (
                    <tr key={dim.key}>
                      <td className="py-1.5 text-foreground font-human">{dim.label}</td>
                      <td className="py-1.5 text-right font-machine text-foreground">{dim.format(sectionVal)}</td>
                      <td className="py-1.5 text-right font-machine text-muted-foreground">{dim.format(meanVal)}</td>
                      <td className="py-1.5 text-right font-machine text-ambre">{dim.format(delta)}</td>
                      <td className="py-1.5">
                        <div className="h-1.5 w-full rounded-full bg-muted/50 overflow-hidden">
                          <div
                            className={cn("h-full rounded-full transition-all duration-500", barColor)}
                            style={{ width: `${Math.max(barPct, 1)}%` }}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

// ── Composant principal ───────────────────────────────────────────────

export const ConsistencyLabPanel: React.FC<ConsistencyLabPanelProps> = ({ text }) => {
  const [report, setReport] = useState<ConsistencyReport | null>(null);
  const [computing, setComputing] = useState(false);

  const wordCount = useMemo(() => countWords(text), [text]);
  const isTooShort = wordCount < 200;

  const handleAnalyze = useCallback(() => {
    if (isTooShort) return;
    setComputing(true);
    requestAnimationFrame(() => {
      const r = analyzeConsistency(text);
      setReport(r);
      setComputing(false);
    });
  }, [text, isTooShort]);

  // Invalider le rapport si le texte change
  const handleTextChange = useCallback(() => {
    setReport(null);
  }, []);

  // Détecter si le texte a changé (on invalide à chaque render si pas de rapport)
  // On utilise un effet simple : le bouton relance l'analyse
  const maxDistance = report
    ? Math.max(...report.sections.map((s) => s.distanceFromMean.styleDistance), 0.001)
    : 1;

  return (
    <div className="space-y-4">
      {/* ── Header ── */}
      <div className="flex items-center gap-2">
        <div className="p-2 rounded-xl bg-signal/10 text-signal">
          <FlaskConical className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-lg font-semibold text-foreground">
            Laboratoire de cohérence
          </h3>
          <p className="text-xs text-muted-foreground font-human">
            Détecte les sections dont le style dévie de l'ensemble du texte
          </p>
        </div>
      </div>

      {/* ── Message si texte trop court ── */}
      {isTooShort ? (
        <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/5 text-sm space-y-1">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            <span className="font-medium text-amber-500">Texte trop court</span>
          </div>
          <p className="text-muted-foreground font-human">
            Le laboratoire de cohérence nécessite au moins 200 mots pour comparer les sections stylistiques.
            Actuellement : <span className="font-machine text-foreground">{wordCount}</span> mots.
          </p>
        </div>
      ) : (
        <>
          {/* ── Bouton analyser ── */}
          <div className="flex justify-center">
            <Button
              onClick={handleAnalyze}
              disabled={computing || wordCount < 200}
              size="lg"
              className="font-machine"
            >
              <FlaskConical className="w-4 h-4" />
              {computing ? "Analyse en cours…" : "Analyser la cohérence"}
            </Button>
          </div>

          {/* ── Résultats ── */}
          {report && (
            <div className="animate-fade-in space-y-4">
              {/* ACI Score */}
              <div
                className={cn(
                  "p-6 rounded-xl border border-border bg-card/80 ring-2 text-center",
                  aciRingBg(report.summary.authorConsistencyIndex),
                )}
              >
                <p className="text-xs text-muted-foreground font-machine uppercase tracking-wider mb-1">
                  Indice de cohérence de l'auteur (ACI)
                </p>
                <p
                  className={cn(
                    "text-5xl font-bold font-machine",
                    aciColor(report.summary.authorConsistencyIndex),
                  )}
                >
                  {report.summary.authorConsistencyIndex}
                </p>
                <p className="text-lg font-human text-foreground mt-2">
                  {report.summary.authorConsistencyIndex >= 80
                    ? "Style très cohérent"
                    : report.summary.authorConsistencyIndex >= 60
                      ? "Cohérence modérée"
                      : "Style incohérent — sections très variables"}
                </p>
              </div>

              {/* Summary bar */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Badge variant="outline" className="font-machine">
                  <BarChart3 className="w-3 h-3 mr-1" />
                  {report.summary.totalSections} section{report.summary.totalSections > 1 ? "s" : ""}
                </Badge>
                <Badge variant="signal" className="font-machine">
                  <ShieldCheck className="w-3 h-3 mr-1" />
                  {report.summary.consistent} cohérent{report.summary.consistent > 1 ? "s" : ""}
                </Badge>
                {report.summary.warnings > 0 && (
                  <Badge variant="ambre" className="font-machine">
                    <AlertTriangle className="w-3 h-3 mr-1" />
                    {report.summary.warnings} attention
                  </Badge>
                )}
                {report.summary.flagged > 0 && (
                  <Badge variant="destructive" className="font-machine">
                    <ShieldAlert className="w-3 h-3 mr-1" />
                    {report.summary.flagged} signalé{report.summary.flagged > 1 ? "s" : ""}
                  </Badge>
                )}
              </div>

              {/* Section timeline */}
              <div className="p-4 rounded-xl border border-border bg-card/80">
                <p className="text-xs text-muted-foreground font-machine uppercase tracking-wider mb-4">
                  Timeline des sections
                </p>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {report.sections.map((section) => {
                    const barWidth = (section.distanceFromMean.styleDistance / maxDistance) * 100;
                    return (
                      <div key={section.index} className="flex items-center gap-3">
                        <span className="font-machine text-xs text-muted-foreground w-8 text-right shrink-0">
                          {section.label}
                        </span>
                        <div className="flex-1 h-5 rounded-full bg-muted/50 overflow-hidden relative">
                          <div
                            className={cn(
                              "h-full rounded-full transition-all duration-500",
                              statusColor(section.status),
                            )}
                            style={{ width: `${Math.max(barWidth, 2)}%` }}
                          />
                          <span className="absolute inset-0 flex items-center px-2 text-[10px] font-machine font-medium text-foreground/80">
                            {section.distanceFromMean.styleDistance.toFixed(1)}
                          </span>
                        </div>
                        <Badge
                          variant={statusBadgeVariant(section.status)}
                          className="shrink-0 text-[10px] px-1.5 py-0"
                        >
                          {statusLabel(section.status)}
                        </Badge>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Deviating sections detail */}
              {report.sections.some((s) => s.status !== "consistent") && (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground font-machine uppercase tracking-wider">
                    Sections déviantes
                  </p>
                  <div className="space-y-2">
                    {report.sections
                      .filter((s) => s.status !== "consistent")
                      .map((section) => (
                        <DeviatingSectionCard
                          key={section.index}
                          section={section}
                          overallFingerprint={report.overallFingerprint}
                          maxDistance={maxDistance}
                        />
                      ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};