import { useCallback } from "react";
import { analyzeText as analyze } from "@/lib/textAnalysis";
import { analysisCache } from "@/lib/analysisCache";

export type {
  AIAnalysisResult,
  AnalysisDetail,
  ChecklistItem,
  Severity,
} from "@/lib/textAnalysis";

/** Hook fin qui expose le moteur d'analyse local (src/lib/textAnalysis). */
export const useAIDetector = () => {
  const analyzeText = useCallback((text: string) => {
    const cached = analysisCache.get(text);
    if (cached) return cached;
    const result = analyze(text);
    analysisCache.set(text, result);
    return result;
  }, []);
  return { analyzeText };
};
