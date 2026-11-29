import { createContext } from "react";
import type { AIAnalysisResult } from "@/hooks/useAIDetector";
import type { HybridAnalysis, ModelState, ModelInfo } from "@/lib/ml/types";

/* ── Public shape ── */

export interface AnalysisState {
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

export const AnalysisContext = createContext<AnalysisState | null>(null);
