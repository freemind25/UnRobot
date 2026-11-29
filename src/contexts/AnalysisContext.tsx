/* ── Hook du contexte d'analyse ───────────────────────────────
   Le provider vit dans `AnalysisProvider.tsx` et le contexte dans
   `analysisContext.ts` : ce module n'exporte que le hook et son type,
   ce qui garde le Fast Refresh opérationnel.
   ────────────────────────────────────────────────────────────── */

export type { AnalysisState } from "./analysisContext";
export { useAnalysis } from "./useAnalysis";
