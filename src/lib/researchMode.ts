/**
 * Research Mode — academic-focused analysis adjustments.
 *
 * When active, adjusts LIC weights to prioritize:
 * - Structural rigor over naturalness
 * - Citation patterns and formal register
 * - Depth and specificity metrics
 * - Vocabulary precision
 *
 * Does NOT run any additional analysis — only reweights existing scores.
 */

export interface ResearchModeConfig {
  active: boolean;
  /** Custom weights for research mode (override LIC defaults) */
  weights: Record<string, number>;
  /** Additional metrics to highlight */
  highlightedMetrics: string[];
  /** Label for the mode toggle */
  label: string;
  description: string;
}

/** Default research mode configuration */
export const RESEARCH_MODE: ResearchModeConfig = {
  active: false,
  label: "Mode Recherche",
  description:
    "Optimisé pour les textes académiques : privilégie la rigueur structurelle et la profondeur.",
  weights: {
    // Higher weight on depth, vocabulary, structure, perplexity
    // Lower weight on personalization, voice, perfection
    burstiness: 0.04,
    transition: 0.08, // connectors are expected in academic writing
    perfection: 0.03, // academic texts are expected to be well-structured
    voice: 0.02, // less personal voice expected
    perplexity: 0.12, // complexity is expected and good
    vocabulary: 0.1, // rich vocabulary expected
    depth: 0.15, // depth is critical in academic writing
    structure: 0.1, // structure matters
    semanticRepetition: 0.06,
    personalization: 0.02, // less personalization expected
    paraphrase: 0.06,
    style: 0.06,
    paragraphBalance: 0.05,
    entropy: 0.04,
    compressionRatio: 0.04,
    zipf: 0.03,
  },
  highlightedMetrics: [
    "depth",
    "vocabulary",
    "perplexity",
    "structure",
    "entropy",
  ],
};

/** Get research mode weights (returns null if not active) */
export function getResearchWeights(): Record<string, number> | null {
  try {
    const stored = localStorage.getItem("unrobot-research-mode");
    if (stored === "true") return RESEARCH_MODE.weights;
  } catch {
    /* ignore */
  }
  return null;
}

/** Toggle research mode */
export function setResearchMode(active: boolean): void {
  try {
    localStorage.setItem("unrobot-research-mode", String(active));
  } catch {
    /* ignore */
  }
}

/** Check if research mode is active */
export function isResearchModeActive(): boolean {
  try {
    return localStorage.getItem("unrobot-research-mode") === "true";
  } catch {
    return false;
  }
}