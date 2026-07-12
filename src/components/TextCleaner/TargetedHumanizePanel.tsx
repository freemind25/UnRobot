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

import React, { useState, useCallback, useMemo, useEffect, useRef } from "react";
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
import {
  checkOmniRoute,
  saveOmniRouteConfig,
  loadOmniRouteConfig,
  getGateway,
  type OmniRouteStatus,
} from "@/lib/llmGateway";
import {
  humanizeBatchWithLLM,
  humanizeSentenceWithLLM,
  isLLMAvailable,
  type LLMHumanizeOptions,
  type LLMRewriteResult,
} from "@/lib/llmHumanizer";
import { splitSentences } from "@/lib/utils";
import { analyzeText } from "@/lib/textAnalysis";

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

function ZapIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  );
}

function SettingsIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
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

  // ── OmniRoute state ───────────────────────────────────────────
  const [useLLM, setUseLLM] = useState(() => {
    const saved = loadOmniRouteConfig();
    return (saved as Record<string, unknown>)?.useLLM === true;
  });
  const [omniStatus, setOmniStatus] = useState<OmniRouteStatus | null>(null);
  const [showOmniSettings, setShowOmniSettings] = useState(false);
  const [omniApiKey, setOmniApiKey] = useState(() => {
    const saved = loadOmniRouteConfig();
    return (saved as Record<string, unknown>)?.apiKey ?? "";
  });
  const [omniBaseUrl, setOmniBaseUrl] = useState(() => {
    const saved = loadOmniRouteConfig();
    return (saved as Record<string, unknown>)?.baseUrl ?? "http://localhost:20128";
  });
  const [llmProgress, setLlmProgress] = useState<{ current: number; total: number } | null>(null);
  const [llmTokensUsed, setLlmTokensUsed] = useState(0);
  const [isInstalling, setIsInstalling] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Vérifier OmniRoute au montage et quand la config change
  const doCheck = useCallback(async () => {
    if (omniApiKey || omniBaseUrl !== "http://localhost:20128") {
      getGateway().updateConfig({ apiKey: omniApiKey, baseUrl: omniBaseUrl });
    }
    return checkOmniRoute();
  }, [omniApiKey, omniBaseUrl]);

  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      const status = await doCheck();
      if (!cancelled) setOmniStatus(status);
    };
    check();
    const interval = setInterval(check, 30_000);
    return () => { cancelled = true; clearInterval(interval); };
  }, [doCheck]);

  // ── Installation OmniRoute via bouton ─────────────────────────
  const handleInstallOmniRoute = useCallback(async () => {
    setIsInstalling(true);
    toast.info("Installation d'OmniRoute en cours...");

    try {
      // Tenter d'utiliser l'API Tauri shell si disponible (app desktop)
      const tauri = (window as Record<string, unknown>).__TAURI__;
      if (tauri) {
        const { Command } = await import("@tauri-apps/plugin-shell");
        const install = Command.create("npm", ["install", "-g", "omniroute"]);
        await install.execute();
        const launch = Command.create("omniroute", []);
        await launch.spawn();

        toast.success("OmniRoute installé et lancé. Connexion en cours...");
      } else {
        // Mode web : copier la commande dans le presse-papier et ouvrir le lien doc
        await navigator.clipboard.writeText("npm i -g omniroute && omniroute");
        toast.success("Commande copiée ! Collez-la dans un terminal puis attendez la connexion automatique.");
        window.open("https://omniroute.online/#quickstart", "_blank");
      }

      // Polling rapide (toutes les 2s) pour détecter quand OmniRoute est prêt
      if (pollRef.current) clearInterval(pollRef.current);
      let attempts = 0;
      const maxAttempts = 60; // 2 minutes max
      pollRef.current = setInterval(async () => {
        attempts++;
        const status = await doCheck();
        setOmniStatus(status);
        if (status.available || attempts >= maxAttempts) {
          if (pollRef.current) clearInterval(pollRef.current);
          pollRef.current = null;
          setIsInstalling(false);
          if (status.available) {
            setUseLLM(true);
            toast.success(`OmniRoute connecté — ${status.modelCount} modèles disponibles !`);
          } else if (attempts >= maxAttempts) {
            toast.error("OmniRoute n'a pas pu être détecté. Vérifiez votre terminal.");
          }
        }
      }, 2_000);
    } catch (err) {
      setIsInstalling(false);
      toast.error(`Erreur : ${err instanceof Error ? err.message : String(err)}`);
    }
  }, [doCheck]);

  // Nettoyer le polling au démontage
  useEffect(() => {
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, []);

  // Persister le toggle LLM
  useEffect(() => {
    saveOmniRouteConfig({ useLLM, apiKey: omniApiKey, baseUrl: omniBaseUrl });
  }, [useLLM, omniApiKey, omniBaseUrl]);

  const handleHumanize = useCallback(async () => {
    if (!text.trim()) {
      toast.error("Entrez un texte à analyser.");
      return;
    }
    setIsProcessing(true);
    setLlmProgress(null);
    setLlmTokensUsed(0);

    try {
      // ── Étape 1 : Analyse locale (identifie les phrases à réécrire) ──
      const localResult = performTargetedHumanize(text, {
        rewriteThreshold,
        mode,
        previousHistory: history,
      });

      // Si aucune phrase à réécrire, on s'arrête
      if (localResult.rewrites.length === 0) {
        setResult(localResult);
        setHistory(localResult.history);
        onTextChange(localResult.humanizedText);
        toast.info("Aucune phrase à réécrire — le texte semble déjà naturel.");
        setIsProcessing(false);
        return;
      }

      // ── Étape 2 : Si LLM activé + OmniRoute dispo, réécrire via LLM ──
      let finalResult = localResult;
      const totalTokens = { used: 0 };

      if (useLLM && omniStatus?.available) {
        const sentencesToRewrite = localResult.rewrites.map(rw => ({
          id: rw.sentenceId,
          text: rw.originalText,
          score: rw.originalScore,
        }));

        setLlmProgress({ current: 0, total: sentencesToRewrite.length });

        try {
          const llmResults = await humanizeBatchWithLLM(sentencesToRewrite, {
            mode,
            intensity: "moderate",
            variantCount: 2,
            compression: "standard",
            onProgress: (current, total) => setLlmProgress({ current, total }),
          });

          // Fusionner les résultats LLM avec le résultat local
          const llmMap = new Map(llmResults.map(r => [r.sentenceId, r]));

          const mergedRewrites = localResult.rewrites.map(rw => {
            const llmRewrite = llmMap.get(rw.sentenceId);
            if (llmRewrite && llmRewrite.proposals.length > 0) {
              // Fusionner : propositions LLM en premier, puis les locales
              const mergedProposals = [
                ...llmRewrite.proposals.map(p => ({
                  ...p,
                  changes: [
                    { type: "llm", original: rw.originalText, replacement: p.text, reason: `LLM via ${llmRewrite.provider ?? "auto"}` },
                  ],
                })),
                ...rw.proposals,
              ];

              // Sélectionner la meilleure (LLM ou local)
              let bestIdx = 0;
              let bestScore = mergedProposals[0]?.estimatedScore ?? 100;
              for (let i = 1; i < mergedProposals.length; i++) {
                if (mergedProposals[i].estimatedScore < bestScore) {
                  bestScore = mergedProposals[i].estimatedScore;
                  bestIdx = i;
                }
              }

              totalTokens.used += llmRewrite.tokensUsed ?? 0;

              return {
                ...rw,
                proposals: mergedProposals,
                selectedProposal: bestIdx,
              };
            }
            return rw;
          });

          // Reconstruire le texte avec les meilleures propositions
          let rebuiltText = text;
          const spans = [] as { id: number; text: string; start: number; end: number }[];
          const sentences = splitSentences(text);
          let searchFrom = 0;
          for (let i = 0; i < sentences.length; i++) {
            const idx = text.indexOf(sentences[i], searchFrom);
            if (idx === -1) continue;
            spans.push({ id: i + 1, text: sentences[i], start: idx, end: idx + sentences[i].length });
            searchFrom = idx + sentences[i].length;
          }

          const sortedMerged = [...mergedRewrites]
            .filter(r => r.proposals[r.selectedProposal]?.text !== r.originalText)
            .sort((a, b) => {
              const sA = spans.find(s => s.id === a.sentenceId)!;
              const sB = spans.find(s => s.id === b.sentenceId)!;
              return sB.start - sA.start;
            });

          for (const rw of sortedMerged) {
            const span = spans.find(s => s.id === rw.sentenceId)!;
            const selected = rw.proposals[rw.selectedProposal];
            if (selected) {
              rebuiltText =
                rebuiltText.substring(0, span.start) +
                selected.text +
                rebuiltText.substring(span.end);
            }
          }

          const globalAfter = analyzeText(rebuiltText).score;

          finalResult = {
            ...localResult,
            humanizedText: rebuiltText,
            rewrites: mergedRewrites,
            scoreAfter: globalAfter,
          };
        } catch (llmErr) {
          toast.warning(`LLM indisponible, fallback sur le moteur local. (${llmErr instanceof Error ? llmErr.message : String(llmErr)})`);
          // On garde le résultat local comme fallback
        }
      }

      setLlmTokensUsed(totalTokens.used);
      setResult(finalResult);
      setHistory(finalResult.history);
      onTextChange(finalResult.humanizedText);

      const improved = finalResult.rewrittenCount > 0;
      const llmNote = useLLM && omniStatus?.available ? " (LLM OmniRoute)" : "";
      if (improved) {
        toast.success(
          `${finalResult.rewrittenCount} phrase${finalResult.rewrittenCount > 1 ? "s" : ""} réécrite${finalResult.rewrittenCount > 1 ? "s" : ""}${llmNote} — ` +
          `score : ${Math.round(finalResult.scoreBefore)}% → ${Math.round(finalResult.scoreAfter)}%`
        );
      }

      // F7 async : vérification ML en parallèle
      if (mlAnalyze) {
        verifyWithML(text, finalResult.humanizedText, mlAnalyze)
          .then(mlData => {
            setResult(prev => prev ? {
              ...prev,
              verification: { ...prev.verification, mlBefore: mlData.mlBefore, mlAfter: mlData.mlAfter },
            } : prev);
          })
          .catch(() => {});

        if (finalResult.rewrites.length > 0 && finalResult.rewrites.length <= 20) {
          verifyPerSentenceWithML(
            finalResult.rewrites.map(rw => ({ sentenceId: rw.sentenceId, originalText: rw.originalText })),
            finalResult.humanizedText,
            finalResult.verification.perSentence,
            mlAnalyze,
          )
            .then(enriched => {
              setResult(prev => prev ? {
                ...prev,
                verification: { ...prev.verification, perSentence: enriched },
              } : prev);
            })
            .catch(() => {});
        }
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erreur pendant l'humanisation ciblée.");
    } finally {
      setIsProcessing(false);
      setLlmProgress(null);
    }
  }, [text, mode, rewriteThreshold, history, mlAnalyze, onTextChange, useLLM, omniStatus]);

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

      {/* ── OmniRoute LLM Toggle ────────────────────────────────── */}
      <div className="rounded-lg border border-border bg-card/50 p-3 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ZapIcon className="h-4 w-4 text-amber-500" />
            <span className="text-xs font-semibold text-foreground">OmniRoute (LLM)</span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${
              omniStatus?.available
                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                : "bg-muted text-muted-foreground"
            }`}>
              {omniStatus === null
                ? "Vérification..."
                : omniStatus.available
                  ? `${omniStatus.modelCount ?? "?"} modèles`
                  : "Non détecté"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowOmniSettings(p => !p)}
              className="text-muted-foreground hover:text-foreground transition-colors"
              title="Configuration OmniRoute"
            >
              <SettingsIcon className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              role="switch"
              aria-checked={useLLM}
              onClick={() => setUseLLM(p => !p)}
              disabled={!omniStatus?.available && useLLM === false}
              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                useLLM
                  ? "bg-amber-500"
                  : "bg-muted"
              } ${!omniStatus?.available && useLLM === false ? "opacity-50" : ""}`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                  useLLM ? "translate-x-4.5" : "translate-x-0.5"
                }`}
              />
            </button>
          </div>
        </div>

        {useLLM && omniStatus?.available && (
          <p className="text-[10px] text-muted-foreground leading-relaxed">
            OmniRoute réécrit les phrases suspectes via un LLM (236 providers, auto-fallback).
            Les propositions locales sont gardées en fallback. Latence : {omniStatus.latencyMs ?? "?"}ms.
          </p>
        )}

        {!omniStatus?.available && (
          <div className="space-y-2">
            <button
              type="button"
              onClick={handleInstallOmniRoute}
              disabled={isInstalling}
              className={`w-full rounded-lg text-white text-xs font-medium py-2 px-3 flex items-center justify-center gap-2 transition-colors ${
                isInstalling
                  ? "bg-amber-500/70 cursor-wait"
                  : "bg-amber-500 hover:bg-amber-600"
              }`}
            >
              {isInstalling ? (
                <>
                  <svg className="h-3.5 w-3.5 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Détection en cours…
                </>
              ) : (
                <>
                  <ZapIcon className="h-3.5 w-3.5" />
                  Installer & lancer OmniRoute
                </>
              )}
            </button>
            {isInstalling && (
              <p className="text-[10px] text-muted-foreground text-center animate-pulse">
                Recherche d'OmniRoute sur le port 20128…
              </p>
            )}
          </div>
        )}

        {/* Settings panel */}
        {showOmniSettings && (
          <div className="border-t border-border pt-3 space-y-2">
            <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider block">
              Configuration OmniRoute
            </label>
            <div className="space-y-2">
              <input
                type="text"
                value={omniBaseUrl}
                onChange={e => setOmniBaseUrl(e.target.value)}
                placeholder="http://localhost:20128"
                className="w-full text-xs bg-muted/50 border border-border rounded-md px-2.5 py-1.5 text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-blue-500/50"
              />
              <input
                type="password"
                value={omniApiKey}
                onChange={e => setOmniApiKey(e.target.value)}
                placeholder="Clé API (optionnel — vide = auth dashboard)"
                className="w-full text-xs bg-muted/50 border border-border rounded-md px-2.5 py-1.5 text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-blue-500/50"
              />
              {omniStatus && (
                <div className="text-[10px] text-muted-foreground">
                  {omniStatus.available
                    ? `Connecté — ${omniStatus.modelCount} modèles, ${omniStatus.latencyMs}ms`
                    : `Erreur : ${omniStatus.error}`}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Launch button */}
      <button
        type="button"
        onClick={handleHumanize}
        disabled={isProcessing || !text.trim()}
        className={`w-full rounded-lg disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium py-2.5 px-4 flex items-center justify-center gap-2 transition-colors ${
          useLLM && omniStatus?.available
            ? "bg-gradient-to-r from-blue-600 to-amber-500 hover:from-blue-700 hover:to-amber-600"
            : "bg-blue-600 hover:bg-blue-700"
        }`}
      >
        {isProcessing ? (
          <>
            <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            {llmProgress
              ? `LLM : ${llmProgress.current}/${llmProgress.total} phrases…`
              : "Analyse en cours…"}
          </>
        ) : (
          <>
            {useLLM && omniStatus?.available
              ? <ZapIcon className="h-4 w-4" />
              : <SparklesIcon className="h-4 w-4" />}
            {result
              ? "Relancer l'humanisation"
              : useLLM && omniStatus?.available
                ? "Lancer l'humanisation LLM"
                : "Lancer l'humanisation ciblée"}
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
            {llmTokensUsed > 0 && (
              <>
                <span className="text-border">|</span>
                <span className="text-amber-500 font-medium">{llmTokensUsed} tokens LLM</span>
              </>
            )}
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