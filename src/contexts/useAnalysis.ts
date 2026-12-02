import { useContext } from "react";
import { AnalysisContext, type AnalysisState } from "./analysisContext";

export const useAnalysis = (): AnalysisState => {
  const c = useContext(AnalysisContext);
  if (!c) throw new Error("useAnalysis must be used within AnalysisProvider");
  return c;
};
