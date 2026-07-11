import React, {
  createContext, useContext, useState, useCallback, useMemo, type ReactNode,
} from "react";
import { useTextCleaner } from "@/hooks/useTextCleaner";
import { useAIDetector, type AIAnalysisResult } from "@/hooks/useAIDetector";
import { useMLDetector } from "@/hooks/useMLDetector";
import type { HybridAnalysis, ModelState, ModelInfo } from "@/lib/ml/types";
import {
  performTargetedHumanize,
  verifyWithML,
  applyProposal,
  type TargetedHumanizeResult,
  type TargetedMode,
  type VersionSnapshot,
} from "@/lib/targetedHumanizer";

/* ── Public shape ── */

interface AnalysisState {
  /* from useTextCleaner */
  text: string;
  setText: (t: string) => void;
  isProcessing: boolean;
  isHumanizing: boolean;
  isCleaned: boolean;
  isHumanized: boolean;
  stats: import("@/lib/cleaner").CleanStats | null;
  humanizeStats: import("@/lib/humanizer").HumanizeStats | null;
  intensity: import("@/lib/humanizer").HumanizeIntensity;
  setIntensity: (i: import("@/lib/humanizer").HumanizeIntensity) => void;
  mode: import("@/lib/humanizer").HumanizeMode;
  setMode: (m: import("@/lib/humanizer").HumanizeMode) => void;
  untilNatural: boolean;
  setUntilNatural: (v: boolean) => void;
  profile: import("@/lib/writerProfile").WriterProfile | null;
  setProfile: (p: import("@/lib/writerProfile").WriterProfile | null) => void;
  performClean: () => void;
  performHumanize: () => void;
  undo: () => void;
  canUndo: boolean;
  clearAll: () => void;
  wordCount: number;
  /* analysis (new) */
  analysis: AIAnalysisResult | null;
  isAnalyzing: boolean;
  hybrid: HybridAnalysis | null;
  runAnalysis: () => void;
  setAnalysis: (a: AIAnalysisResult | null) => void;
  showFixes: boolean;
  setShowFixes: (v: boolean) => void;
  /* ML */
  modelState: ModelState | undefined;
  modelInfo: ModelInfo | null;
  isMLInitializing: boolean;
  /* ── Phase 3 : Targeted Humanize (F4-F8, F10) ── */
  targetedResult: TargetedHumanizeResult | null;
  isTargetedProcessing: boolean;
  targetedMode: TargetedMode;
  setTargetedMode: (m: TargetedMode) => void;
  targetedHistory: VersionSnapshot[];
  runTargetedHumanize: (rewriteThreshold?: number) => void;
  selectProposal: (sentenceId: number, proposalIndex: number) => void;
  restoreVersion: (versionId: string) => void;
  clearTargeted: () => void;
}

const Ctx = createContext<AnalysisState | null>(null);

export const AnalysisProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const tc = useTextCleaner();
  const { analyzeText } = useAIDetector();
  const ml = useMLDetector();

  const [analysis, setAnalysis] = useState<AIAnalysisResult | null>(null);
  const [hybrid, setHybrid] = useState<HybridAnalysis | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [showFixes, setShowFixes] = useState(false);

  /* ── Phase 3 state ── */
  const [targetedResult, setTargetedResult] = useState<TargetedHumanizeResult | null>(null);
  const [isTargetedProcessing, setIsTargetedProcessing] = useState(false);
  const [targetedMode, setTargetedMode] = useState<TargetedMode>("naturel");
  const [targetedHistory, setTargetedHistory] = useState<VersionSnapshot[]>([]);

  const runAnalysis = useCallback(() => {
    if (!tc.text.trim()) return;
    setIsAnalyzing(true);
    window.requestAnimationFrame(async () => {
      const result = analyzeText(tc.text);
      setAnalysis(result);
      if (result.score > 60) setShowFixes(true);
      try { setHybrid(await ml.analyzeWithML(tc.text)); } catch { setHybrid(null); }
      setIsAnalyzing(false);
    });
  }, [tc.text, analyzeText, ml.analyzeWithML]);

  /** F4-F7+F10 : Lancer l'humanisation ciblée */
  const runTargetedHumanize = useCallback((rewriteThreshold = 40) => {
    if (!tc.text.trim()) return;
    setIsTargetedProcessing(true);
    window.requestAnimationFrame(() => {
      try {
        const result = performTargetedHumanize(tc.text, {
          rewriteThreshold,
          mode: targetedMode,
          previousHistory: targetedHistory,
        });
        setTargetedResult(result);
        setTargetedHistory(result.history);
        tc.setText(result.humanizedText);

        // F7 async : enrichir avec ML si dispo
        ml.analyzeWithML(tc.text).then(mlBefore => {
          return ml.analyzeWithML(result.humanizedText).then(mlAfter => ({ mlBefore, mlAfter }));
        }).then(({ mlBefore, mlAfter }) => {
          setTargetedResult(prev => prev ? {
            ...prev,
            verification: {
              ...prev.verification,
              mlBefore: { heuristic: mlBefore.heuristicScore, ml: mlBefore.mlScore, combined: mlBefore.combinedScore },
              mlAfter: { heuristic: mlAfter.heuristicScore, ml: mlAfter.mlScore, combined: mlAfter.combinedScore },
            },
          } : prev);
        }).catch(() => { /* ML non dispo — verification heuristique only */ });
      } catch {
        /* error silently handled */
      } finally {
        setIsTargetedProcessing(false);
      }
    });
  }, [tc, targetedMode, targetedHistory, ml]);

  /** F5 : Sélectionner une proposition alternative */
  const selectProposal = useCallback((sentenceId: number, proposalIndex: number) => {
    if (!targetedResult) return;
    const { text: newText, updatedResult } = applyProposal(tc.text, sentenceId, proposalIndex, targetedResult);
    setTargetedResult(updatedResult);
    tc.setText(newText);
  }, [tc, targetedResult]);

  /** F8 : Restaurer une version */
  const restoreVersion = useCallback((versionId: string) => {
    const snapshot = targetedHistory.find(v => v.id === versionId);
    if (!snapshot) return;
    tc.setText(snapshot.text);
    setTargetedResult({
      humanizedText: snapshot.text,
      rewrites: snapshot.rewrites,
      ignoredCount: 0,
      rewrittenCount: snapshot.rewrites.length,
      scoreBefore: snapshot.globalScoreBefore,
      scoreAfter: snapshot.globalScoreAfter,
      verification: snapshot.verification,
      mode: targetedMode,
      history: targetedHistory,
      currentSnapshot: snapshot,
    });
  }, [tc, targetedHistory, targetedMode]);

  /** Reset l'état ciblé */
  const clearTargeted = useCallback(() => {
    setTargetedResult(null);
    setTargetedHistory([]);
  }, []);

  const clearAll = useCallback(() => {
    tc.clearAll();
    setAnalysis(null);
    setHybrid(null);
    setShowFixes(false);
    clearTargeted();
  }, [tc, clearTargeted]);

  const value = useMemo<AnalysisState>(() => ({
    ...tc,
    analysis, isAnalyzing, hybrid, runAnalysis, setAnalysis,
    showFixes, setShowFixes,
    modelState: ml.modelState, modelInfo: ml.modelInfo, isMLInitializing: ml.isInitializing,
    clearAll,
    /* Phase 3 */
    targetedResult,
    isTargetedProcessing,
    targetedMode,
    setTargetedMode,
    targetedHistory,
    runTargetedHumanize,
    selectProposal,
    restoreVersion,
    clearTargeted,
  }), [tc, analysis, isAnalyzing, hybrid, runAnalysis, showFixes,
    ml.modelState, ml.modelInfo, ml.isInitializing, clearAll,
    targetedResult, isTargetedProcessing, targetedMode, targetedHistory,
    runTargetedHumanize, selectProposal, restoreVersion, clearTargeted]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
};

export const useAnalysis = (): AnalysisState => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAnalysis must be used within AnalysisProvider");
  return c;
};