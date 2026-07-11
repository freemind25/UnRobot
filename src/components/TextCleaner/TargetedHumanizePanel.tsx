/**
 * TargetedHumanizePanel — UI Phase 3 : F4/F5/F6/F7/F8/F10.
 *
 * Panel d'humanisation ciblée avec :
 * - Sélection du mode (F10)
 * - Lancement de l'humanisation ciblée (F4+F6)
 * - Affichage des propositions A/B/C par phrase (F5)
 * - Vérification avant/après (F7)
 * - Historique des versions (F8)
 */

import React, { useState, useCallback, useMemo } from "react";
import { toast } from "sonner";
import {
  performTargetedHumanize,
  verifyWithML,
  verifyPerSentenceWithML,
  restoreVersion,
  applyProposal,
  TARGETED_MODES,
  type TargetedHumanizeResult,
  type TargetedMode,
  type TargetedModeInfo,
  type RewriteProposal,
  type RewriteVerification,
  type VersionSnapshot,
} from "@/lib/targetedHumanizer";

// ── Icons (lucide) ─────────────────────────────────────────────────

function CheckIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function XIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function ArrowLeftIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" />
    </svg>
  );
}

function HistoryIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

function SparklesIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
    </svg>
  );
}

function CopyIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" /><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </svg>
  );
}

// ── Props ──────────────────────────────────────────────────────────

interface TargetedHumanizePanelProps {
  text: string;
  onTextChange: (newText: string) => void;
  /** Pour F7 : ré-analyse ML complète */
  mlAnalyze?: (text: string) => Promise<{ heuristicScore: number; mlScore: number; combinedScore: number }>;
  /** Seuil de réécriture (default 40) */
  rewriteThreshold?: number;
}

// ── Sub-components ─────────────────────────────────────────────────

function ScoreBadge({ score, size = "sm" }: { score: number; size?: "sm" | "lg" }) {
  const color =
    score >= 70
      ? "bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30"
      : score >= 40
        ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30"
        : "bg-emerald-500/15 text-emerald-600 dark:text-amber-400 border-emerald-500/30";
  const sizeClass = size === "lg" ? "text-lg font-bold px-3 py-1.5" : "text-xs font-semibold px-2 py-0.5";

  return (
    <span className={`inline-flex items-center rounded-full border ${color} ${sizeClass}`}>
      {Math.round(score)}%
    </span>
  );
}

function VerificationCard({ verification }: { verification: RewriteVerification }) {
  const improvement = verification.improvementPoints;
  const isPositive = improvement > 0;

  return (
    <div className="rounded-lg border border-border bg-card/80 p-4 space-y-3">
      <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
        <SparklesIcon className="h-4 w-4 text-blue-500" />
        Vérification automatique (F7)
      </h4>

      <div className="grid grid-cols-2 gap-3 text-xs">
        <div className="space-y-1">
          <span className="text-muted-foreground">Score moyen avant</span>
          <div><ScoreBadge score={verification.avgScoreBefore} /></div>
        </div>
        <div className="space-y-1">
          <span className="text-muted-foreground">Score moyen après</span>
          <div><ScoreBadge score={verification.avgScoreAfter} /></div>
        </div>
      </div>

      {/* Amélioration */}
      <div className={`rounded-md p-3 text-center text-sm font-medium ${
        isPositive
          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
          : "bg-muted text-muted-foreground"
      }`}>
        {isPositive
          ? `Amélioration : -${Math.abs(improvement).toFixed(1)} pts`
          : improvement < 0
            ? `Dégradation : +${Math.abs(improvement).toFixed(1)} pts`
            : "Aucune modification du score"
        }
      </div>

      {/* Compteurs */}
      <div className="flex gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          {verification.improvedCount} améliorée{verification.improvedCount > 1 ? "s" : ""}
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-gray-400" />
          {verification.unchangedCount} inchangée{verification.unchangedCount > 1 ? "s" : ""}
        </span>
        {verification.worsenedCount > 0 && (
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-red-500" />
            {verification.worsenedCount} dégradée{verification.worsenedCount > 1 ? "s" : ""}
          </span>
        )}
      </div>

      {/* ML si disponible */}
      {verification.mlBefore && verification.mlAfter && (
        <div className="border-t border-border pt-3 space-y-2">
          <span className="text-xs text-muted-foreground font-medium">Analyse ML (avant → après)</span>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="text-center">
              <div className="text-muted-foreground">Heuristique</div>
              <div className="font-mono">{verification.mlBefore.heuristic}% → {verification.mlAfter.heuristic}%</div>
            </div>
            <div className="text-center">
              <div className="text-muted-foreground">ML (ONNX)</div>
              <div className="font-mono">{verification.mlBefore.ml}% → {verification.mlAfter.ml}%</div>
            </div>
            <div className="text-center">
              <div className="text-muted-foreground">Combiné</div>
              <div className="font-mono">{verification.mlBefore.combined}% → {verification.mlAfter.combined}%</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ProposalCard({
  proposal,
  isSelected,
  onSelect,
  originalText,
}: {
  proposal: RewriteProposal;
  isSelected: boolean;
  onSelect: () => void;
  originalText: string;
}) {
  const scoreDiff = proposal.estimatedScore - 100; // rough indicator
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`w-full text-left rounded-lg border p-3 transition-all ${
        isSelected
          ? "border-blue-500 bg-blue-500/5 ring-1 ring-blue-500/30"
          : "border-border bg-card/50 hover:bg-accent/30 hover:border-border"
      }`}
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-bold text-muted-foreground uppercase">
          Version {proposal.version}
        </span>
        <ScoreBadge score={proposal.estimatedScore} />
      </div>
      <p className="text-sm text-foreground leading-relaxed line-clamp-3">
        {proposal.text !== originalText ? proposal.text : <em className="text-muted-foreground">Identique à l'original</em>}
      </p>
      {proposal.changes.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {proposal.changes.slice(0, 3).map((c, i) => (
            <span key={i} className="inline-block text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
              {c.type}
            </span>
          ))}
          {proposal.changes.length > 3 && (
            <span className="text-[10px] px-1.5 py-0.5 text-muted-foreground">
              +{proposal.changes.length - 3}
            </span>
          )}
        </div>
      )}
    </button>
  );
}

function RewriteCard({
  rewrite,
  onProposalSelect,
}: {
  rewrite: TargetedHumanizeResult["rewrites"][number];
  onProposalSelect: (sentenceId: number, proposalIndex: number) => void;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="rounded-lg border border-border bg-card/50 overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-3 p-3 text-left hover:bg-accent/20 transition-colors"
      >
        <span className="text-xs font-mono text-muted-foreground w-6">#{rewrite.sentenceId}</span>
        <ScoreBadge score={rewrite.originalScore} />
        <span className={`text-xs px-1.5 py-0.5 rounded ${
          rewrite.intensity === "aggressive" ? "bg-red-500/10 text-red-500" :
          rewrite.intensity === "moderate" ? "bg-amber-500/10 text-amber-500" :
          "bg-emerald-500/10 text-emerald-500"
        }`}>
          {rewrite.intensity}
        </span>
        <p className="flex-1 text-sm text-foreground truncate">
          {rewrite.originalText}
        </p>
        <svg
          className={`h-4 w-4 text-muted-foreground transition-transform ${expanded ? "rotate-180" : ""}`}
          viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {expanded && (
        <div className="border-t border-border p-3 space-y-3">
          <p className="text-xs text-muted-foreground mb-2">
            Phrase originale ({Math.round(rewrite.originalScore)}% IA)
          </p>
          <p className="text-sm text-foreground bg-muted/50 rounded p-2 mb-3">
            {rewrite.originalText}
          </p>

          <div className="space-y-2">
            {rewrite.proposals.map((prop, idx) => (
              <ProposalCard
                key={prop.version}
                proposal={prop}
                isSelected={rewrite.selectedProposal === idx}
                onSelect={() => onProposalSelect(rewrite.sentenceId, idx)}
                originalText={rewrite.originalText}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function HistoryPanel({
  history,
  onRestore,
  onBack,
}: {
  history: VersionSnapshot[];
  onRestore: (versionId: string) => void;
  onBack: () => void;
}) {
  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={onBack}
        className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        Retour
      </button>
      <h3 className="text-sm font-semibold flex items-center gap-2">
        <HistoryIcon className="h-4 w-4" />
        Historique des versions (F8)
      </h3>
      {history.length === 0 ? (
        <p className="text-xs text-muted-foreground p-3 bg-muted/50 rounded-lg text-center">
          Aucune version précédente.
        </p>
      ) : (
        <div className="space-y-2 max-h-[400px] overflow-y-auto">
          {history.map((snap, idx) => {
            const improvement = snap.globalScoreBefore - snap.globalScoreAfter;
            return (
              <button
                key={snap.id}
                type="button"
                onClick={() => onRestore(snap.id)}
                className={`w-full text-left rounded-lg border p-3 transition-colors hover:bg-accent/20 ${
                  idx === history.length - 1
                    ? "border-blue-500/50 bg-blue-500/5"
                    : "border-border bg-card/50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-foreground">
                    {snap.label}
                    {idx === history.length - 1 && (
                      <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-500">
                        Actuelle
                      </span>
                    )}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {new Date(snap.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <div className="flex items-center gap-3 mt-1.5 text-xs text-muted-foreground">
                  <span>Avant: <strong>{Math.round(snap.globalScoreBefore)}%</strong></span>
                  <span>→</span>
                  <span>Après: <strong>{Math.round(snap.globalScoreAfter)}%</strong></span>
                  {improvement > 0 && (
                    <span className="text-emerald-500 font-medium">
                      (-{Math.round(improvement)} pts)
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mt-1 truncate">
                  {snap.text.slice(0, 100)}...
                </p>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ModeSelector({
  selected,
  onSelect,
}: {
  selected: TargetedMode;
  onSelect: (mode: TargetedMode) => void;
}) {
  return (
    <div className="space-y-2">
      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
        Mode de réécriture (F10)
      </label>
      <div className="grid grid-cols-2 gap-2">
        {TARGETED_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => onSelect(m.id)}
            className={`text-left rounded-lg border p-2.5 transition-all ${
              selected === m.id
                ? "border-blue-500 bg-blue-500/5 ring-1 ring-blue-500/30"
                : "border-border bg-card/50 hover:bg-accent/30"
            }`}
          >
            <div className="text-xs font-semibold text-foreground">{m.label}</div>
            <div className="text-[10px] text-muted-foreground mt-0.5">{m.description}</div>
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Main Component ─────────────────────────────────────────────────

export function TargetedHumanizePanel({
  text,
  onTextChange,
  mlAnalyze,
  rewriteThreshold = 40,
}: TargetedHumanizePanelProps) {
  const [mode, setMode] = useState<TargetedMode>("naturel");
  const [result, setResult] = useState<TargetedHumanizeResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState<VersionSnapshot[]>([]);

  const handleHumanize = useCallback(() => {
    if (!text.trim()) {
      toast.error("Entrez un texte à analyser.");
      return;
    }
    setIsProcessing(true);
    // Exécuter de façon synchrone (le moteur est 100% local)
    window.requestAnimationFrame(() => {
      try {
        const res = performTargetedHumanize(text, {
          rewriteThreshold,
          mode,
          previousHistory: history,
        });
        setResult(res);
        setHistory(res.history);
        onTextChange(res.humanizedText);

        if (res.rewrittenCount === 0) {
          toast.info("Aucune phrase à réécrire — le texte semble déjà naturel.");
        } else {
          toast.success(
            `${res.rewrittenCount} phrase${res.rewrittenCount > 1 ? "s" : ""} réécrite${res.rewrittenCount > 1 ? "s" : ""} — ` +
            `score : ${Math.round(res.scoreBefore)}% → ${Math.round(res.scoreAfter)}%`
          );
        }

        // F7 async : lancer la vérification ML en parallèle si disponible
        if (mlAnalyze) {
          // ML global (rapide)
          verifyWithML(text, res.humanizedText, mlAnalyze)
            .then(mlData => {
              setResult(prev => prev ? {
                ...prev,
                verification: {
                  ...prev.verification,
                  mlBefore: mlData.mlBefore,
                  mlAfter: mlData.mlAfter,
                },
              } : prev);
            })
            .catch(() => { /* ML non disponible — on garde la vérification heuristique */ });

          // F7 amélioré : ML par phrase (plus précis, plus lent)
          if (res.rewrites.length > 0 && res.rewrites.length <= 20) {
            verifyPerSentenceWithML(
              res.rewrites.map(rw => ({ sentenceId: rw.sentenceId, originalText: rw.originalText })),
              res.humanizedText,
              res.verification.perSentence,
              mlAnalyze,
            )
              .then(enriched => {
                setResult(prev => prev ? {
                  ...prev,
                  verification: {
                    ...prev.verification,
                    perSentence: enriched,
                  },
                } : prev);
              })
              .catch(() => { /* fallback silencieux */ });
          }
        }
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Erreur pendant l'humanisation ciblée.");
      } finally {
        setIsProcessing(false);
      }
    });
  }, [text, mode, rewriteThreshold, history, mlAnalyze, onTextChange]);

  const handleProposalSelect = useCallback((sentenceId: number, proposalIndex: number) => {
    if (!result) return;
    const { text: newText, updatedResult } = applyProposal(text, sentenceId, proposalIndex, result);
    setResult(updatedResult);
    onTextChange(newText);
    toast.success("Proposition appliquée.");
  }, [text, result, onTextChange]);

  const handleRestore = useCallback((versionId: string) => {
    const snapshot = restoreVersion(history, versionId);
    if (!snapshot) {
      toast.error("Version introuvable.");
      return;
    }
    // Restaurer : recréer le texte et le résultat depuis le snapshot
    onTextChange(snapshot.text);
    setResult({
      humanizedText: snapshot.text,
      rewrites: snapshot.rewrites,
      ignoredCount: 0,
      rewrittenCount: snapshot.rewrites.length,
      scoreBefore: snapshot.globalScoreBefore,
      scoreAfter: snapshot.globalScoreAfter,
      verification: snapshot.verification,
      mode,
      history,
      currentSnapshot: snapshot,
    });
    setShowHistory(false);
    toast.success(`Version "${snapshot.label}" restaurée.`);
  }, [history, mode, onTextChange]);

  const handleCopyResult = useCallback(() => {
    if (!result) return;
    navigator.clipboard.writeText(result.humanizedText)
      .then(() => toast.success("Texte humanisé copié."))
      .catch(() => toast.error("Impossible de copier."));
  }, [result]);

  // ── Render ──────────────────────────────────────────────────────

  if (showHistory) {
    return (
      <div className="p-4 space-y-4">
        <HistoryPanel
          history={history}
          onRestore={handleRestore}
          onBack={() => setShowHistory(false)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4 p-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <SparklesIcon className="h-4 w-4 text-blue-500" />
          Humanisation ciblée
        </h3>
        <div className="flex items-center gap-2">
          {result && (
            <button
              type="button"
              onClick={() => setShowHistory(true)}
              className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
              title="Historique des versions (F8)"
            >
              <HistoryIcon className="h-3.5 w-3.5" />
              V{history.length}
            </button>
          )}
          {result && (
            <button
              type="button"
              onClick={handleCopyResult}
              className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
              title="Copier le texte humanisé"
            >
              <CopyIcon className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* F10 : Mode selector */}
      <ModeSelector selected={mode} onSelect={setMode} />

      {/* Launch button */}
      <button
        type="button"
        onClick={handleHumanize}
        disabled={isProcessing || !text.trim()}
        className="w-full rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium py-2.5 px-4 flex items-center justify-center gap-2 transition-colors"
      >
        {isProcessing ? (
          <>
            <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            Analyse en cours…
          </>
        ) : (
          <>
            <SparklesIcon className="h-4 w-4" />
            {result ? "Relancer l'humanisation" : "Lancer l'humanisation ciblée"}
          </>
        )}
      </button>

      {/* Results */}
      {result && (
        <div className="space-y-4">
          {/* Summary bar */}
          <div className="flex items-center gap-3 text-xs text-muted-foreground p-3 rounded-lg bg-muted/30">
            <span>{result.rewrittenCount} réécrite{result.rewrittenCount > 1 ? "s" : ""}</span>
            <span className="text-border">|</span>
            <span>{result.ignoredCount} conservée{result.ignoredCount > 1 ? "s" : ""}</span>
            <span className="text-border">|</span>
            <span>Global : {Math.round(result.scoreBefore)}% → {Math.round(result.scoreAfter)}%</span>
          </div>

          {/* F7 : Verification */}
          <VerificationCard verification={result.verification} />

          {/* F5 : Rewrites list */}
          {result.rewrites.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Phrases réécrites ({result.rewrites.length})
              </h4>
              <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
                {result.rewrites.map(rw => (
                  <RewriteCard
                    key={rw.sentenceId}
                    rewrite={rw}
                    onProposalSelect={handleProposalSelect}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}