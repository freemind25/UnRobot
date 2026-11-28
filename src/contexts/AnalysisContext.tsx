import React, {
  createContext, useContext, useState, useCallback, useMemo, type ReactNode,
} from "react";
import { useTextCleaner } from "@/hooks/useTextCleaner";
import { useAIDetector, type AIAnalysisResult } from "@/hooks/useAIDetector";
import { useMLDetector } from "@/hooks/useMLDetector";
import type { HybridAnalysis, ModelState, ModelInfo } from "@/lib/ml/types";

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

  const clearAll = useCallback(() => {
    tc.clearAll();
    setAnalysis(null);
    setHybrid(null);
    setShowFixes(false);
  }, [tc]);

  const value = useMemo<AnalysisState>(() => ({
    ...tc,
    analysis, isAnalyzing, hybrid, runAnalysis, setAnalysis,
    showFixes, setShowFixes,
    modelState: ml.modelState, modelInfo: ml.modelInfo, isMLInitializing: ml.isInitializing,
    clearAll,
  }), [tc, analysis, isAnalyzing, hybrid, runAnalysis, showFixes,
    ml.modelState, ml.modelInfo, ml.isInitializing, clearAll]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
};

export const useAnalysis = (): AnalysisState => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAnalysis must be used within AnalysisProvider");
  return c;
};