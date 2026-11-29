import React, { useState, useCallback, useMemo, type ReactNode } from "react";
import { useTextCleaner } from "@/hooks/useTextCleaner";
import { useAIDetector, type AIAnalysisResult } from "@/hooks/useAIDetector";
import { useMLDetector } from "@/hooks/useMLDetector";
import type { HybridAnalysis } from "@/lib/ml/types";
import { AnalysisContext, type AnalysisState } from "./analysisContext";

export const AnalysisProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const tc = useTextCleaner();
  const resetCleaner = tc.clearAll;
  const { analyzeText } = useAIDetector();
  const { modelState, modelInfo, isInitializing, analyzeWithML } = useMLDetector();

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
      try { setHybrid(await analyzeWithML(tc.text)); } catch { setHybrid(null); }
      setIsAnalyzing(false);
    });
  }, [tc.text, analyzeText, analyzeWithML]);

  const clearAll = useCallback(() => {
    resetCleaner();
    setAnalysis(null);
    setHybrid(null);
    setShowFixes(false);
  }, [resetCleaner]);

  const value = useMemo<AnalysisState>(() => ({
    ...tc,
    analysis, isAnalyzing, hybrid, runAnalysis, setAnalysis,
    showFixes, setShowFixes,
    modelState, modelInfo, isMLInitializing: isInitializing,
    clearAll,
  }), [tc, analysis, isAnalyzing, hybrid, runAnalysis, showFixes,
    modelState, modelInfo, isInitializing, clearAll]);

  return <AnalysisContext.Provider value={value}>{children}</AnalysisContext.Provider>;
};
