import { createContext } from "react";
import type { useTextCleaner } from "@/hooks/useTextCleaner";
import type { AIAnalysisResult } from "@/hooks/useAIDetector";
import type { HybridAnalysis, ModelState, ModelInfo } from "@/lib/ml/types";

/* ── Public shape ── */

/* L'état du nettoyeur n'est pas redécrit champ par champ : il est repris du
   hook, pour que les deux signatures ne puissent pas diverger. */
export type AnalysisState = ReturnType<typeof useTextCleaner> & {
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
};

export const AnalysisContext = createContext<AnalysisState | null>(null);
