/**
 * V3-Registry — Derived Metrics.
 *
 * 30 derived/composite metrics computed from existing module outputs.
 * Each function is pure: takes Record<string, number>, returns number 0-100.
 *
 * Groups:
 *   A — Composite Indicators (1–10)
 *   B — Ratio Metrics (11–20)
 *   C — Statistical Signatures (21–30)
 */

// ── Helpers ──────────────────────────────────────────────────────────────

/** Safely get a score, defaulting to 0 if missing. */
function s(scores: Record<string, number>, key: string): number {
  return scores[key] ?? 0;
}

/** Clamp a value to 0–100. */
function clamp(v: number): number {
  return Math.max(0, Math.min(100, v));
}

/** Get all core module scores as an array. */
function coreScores(scores: Record<string, number>): number[] {
  const CORE_IDS = [
    "burstiness", "vocabulary", "semanticRepetition", "paragraphBalance",
    "transition", "entropy", "compressionRatio", "zipf", "passiveVoice",
    "perfection", "voice", "perplexity", "depth", "structure",
    "personalization", "paraphrase", "style",
  ];
  return CORE_IDS.map((id) => s(scores, id));
}

// ══════════════════════════════════════════════════════════════════════════
// Group A — Composite Indicators (1–10)
// ══════════════════════════════════════════════════════════════════════════

/**
 * 1. aiLikelihood — weighted composite of all AI signals (0-100).
 * Higher scores on burstiness, perfection, voice, transition, forensics, pattern
 * indicate stronger AI signature.
 */
export function aiLikelihood(scores: Record<string, number>): number {
  const weights: Record<string, number> = {
    burstiness: 3,
    perfection: 3,
    voice: 2.5,
    transition: 2,
    forensics: 4,
    pattern: 2,
    semanticRepetition: 1.5,
    style: 1.5,
    structure: 1,
    paraphrase: 1,
    passiveVoice: 0.5,
    compressionRatio: 0.5,
    perplexity: 0.5,
    zipf: 0.5,
    entropy: 0.5,
    vocabulary: 0.5,
    depth: 0.5,
    paragraphBalance: 0.5,
    personalization: 0.5,
  };

  let weightedSum = 0;
  let totalWeight = 0;
  for (const [key, w] of Object.entries(weights)) {
    weightedSum += s(scores, key) * w;
    totalWeight += w;
  }

  return clamp(totalWeight > 0 ? (weightedSum / totalWeight) : 0);
}

/**
 * 2. humanConfidence — inverse of aiLikelihood (0-100).
 */
export function humanConfidence(scores: Record<string, number>): number {
  return 100 - aiLikelihood(scores);
}

/**
 * 3. formalityIndex — combination of perfection + voice + transition.
 * High formality = high perfection, formal voice, many transitions.
 */
export function formalityIndex(scores: Record<string, number>): number {
  const val = s(scores, "perfection") * 0.4
    + s(scores, "voice") * 0.3
    + s(scores, "transition") * 0.3;
  return clamp(val);
}

/**
 * 4. readabilityScore — based on vocabulary diversity + inverse of avg sentence complexity.
 * Higher vocabulary diversity + lower complexity = more readable.
 */
export function readabilityScore(scores: Record<string, number>): number {
  const vocab = s(scores, "vocabulary");
  const structure = s(scores, "structure");
  const val = vocab * 0.5 + (100 - structure) * 0.3 + s(scores, "depth") * 0.2;
  return clamp(val);
}

/**
 * 5. rhythmRegularity — combination of burstiness + punctuationRhythm + clauseStructure.
 * Higher values indicate more regular, predictable rhythm (AI-like).
 */
export function rhythmRegularity(scores: Record<string, number>): number {
  const val = (100 - s(scores, "burstiness")) * 0.35
    + s(scores, "punctuationRhythm") * 0.35
    + s(scores, "clauseStructure") * 0.3;
  return clamp(val);
}

/**
 * 6. impersonalityScore — combination of voice + personalization + first-person absence.
 * Higher = more impersonal (formal/AI-like).
 */
export function impersonalityScore(scores: Record<string, number>): number {
  const val = s(scores, "voice") * 0.4
    + (100 - s(scores, "personalization")) * 0.35
    + s(scores, "perfection") * 0.25;
  return clamp(val);
}

/**
 * 7. structuralRigidity — structure + paragraphBalance + clauseStructure uniformity.
 * Higher = more rigid/structured (AI-like).
 */
export function structuralRigidity(scores: Record<string, number>): number {
  const val = s(scores, "structure") * 0.4
    + (100 - s(scores, "paragraphBalance")) * 0.3
    + s(scores, "clauseStructure") * 0.3;
  return clamp(val);
}

/**
 * 8. lexicalRichness — entropy complement + inverse of vocabulary monotony.
 * High entropy + varied vocabulary = rich lexicon.
 */
export function lexicalRichness(scores: Record<string, number>): number {
  const val = s(scores, "entropy") * 0.5
    + (100 - s(scores, "semanticRepetition")) * 0.3
    + s(scores, "vocabulary") * 0.2;
  return clamp(val);
}

/**
 * 9. aiPolish — perfection + transition + pattern density.
 * Measures the "polished" feel typical of AI output.
 */
export function aiPolish(scores: Record<string, number>): number {
  const val = s(scores, "perfection") * 0.4
    + s(scores, "transition") * 0.35
    + s(scores, "pattern") * 0.25;
  return clamp(val);
}

/**
 * 10. naturalnessScore — 100 - average of top 5 AI signals.
 * Identifies the strongest AI indicators and inverts them.
 */
export function naturalnessScore(scores: Record<string, number>): number {
  const aiSignals = [
    s(scores, "perfection"),
    s(scores, "voice"),
    s(scores, "transition"),
    s(scores, "burstiness"),
    s(scores, "forensics"),
  ];
  const avg = aiSignals.reduce((a, b) => a + b, 0) / aiSignals.length;
  return clamp(100 - avg);
}

// ══════════════════════════════════════════════════════════════════════════
// Group B — Ratio Metrics (11–20)
// ══════════════════════════════════════════════════════════════════════════

/**
 * 11. transitionToBurstinessRatio — transition / (burstiness + 1).
 * Ratio scaled to 0-100 range.
 */
export function transitionToBurstinessRatio(scores: Record<string, number>): number {
  const ratio = s(scores, "transition") / (s(scores, "burstiness") + 1);
  return clamp(ratio * 10);
}

/**
 * 12. voiceToPerfectionRatio — voice / (perfection + 1).
 */
export function voiceToPerfectionRatio(scores: Record<string, number>): number {
  const ratio = s(scores, "voice") / (s(scores, "perfection") + 1);
  return clamp(ratio * 10);
}

/**
 * 13. depthToVocabularyRatio — depth / (vocabulary + 1).
 */
export function depthToVocabularyRatio(scores: Record<string, number>): number {
  const ratio = s(scores, "depth") / (s(scores, "vocabulary") + 1);
  return clamp(ratio * 10);
}

/**
 * 14. patternToLengthRatio — pattern score / (text length in hundreds + 1).
 * Uses "pattern" score from allScoresMap. Text length is estimated from
 * word count if available, otherwise defaults to a nominal denominator.
 */
export function patternToLengthRatio(scores: Record<string, number>): number {
  const patternScore = s(scores, "pattern");
  // Use a nominal text length denominator (10 = ~1000 chars) since we don't
  // have direct text length in the scores map.
  const textLengthHundreds = s(scores, "_textLengthHundreds") || 10;
  const ratio = patternScore / (textLengthHundreds + 1);
  return clamp(ratio * 20);
}

/**
 * 15. entropyToZipfRatio — entropy / (zipf + 1).
 */
export function entropyToZipfRatio(scores: Record<string, number>): number {
  const ratio = s(scores, "entropy") / (s(scores, "zipf") + 1);
  return clamp(ratio * 10);
}

/**
 * 16. forensicsToCompositeRatio — forensics / (aiLikelihood + 1).
 */
export function forensicsToCompositeRatio(scores: Record<string, number>): number {
  const ai = aiLikelihood(scores);
  const ratio = s(scores, "forensics") / (ai + 1);
  return clamp(ratio * 5);
}

/**
 * 17. passiveToActiveRatio — passiveVoice / (100 - passiveVoice + 1).
 */
export function passiveToActiveRatio(scores: Record<string, number>): number {
  const passive = s(scores, "passiveVoice");
  const ratio = passive / (100 - passive + 1);
  return clamp(ratio * 100);
}

/**
 * 18. paraphraseToStyleRatio — paraphrase / (style + 1).
 */
export function paraphraseToStyleRatio(scores: Record<string, number>): number {
  const ratio = s(scores, "paraphrase") / (s(scores, "style") + 1);
  return clamp(ratio * 10);
}

/**
 * 19. repetitionToVocabularyRatio — semanticRepetition / (vocabulary + 1).
 */
export function repetitionToVocabularyRatio(scores: Record<string, number>): number {
  const ratio = s(scores, "semanticRepetition") / (s(scores, "vocabulary") + 1);
  return clamp(ratio * 10);
}

/**
 * 20. compressionToEntropyRatio — compressionRatio / (entropy + 1).
 */
export function compressionToEntropyRatio(scores: Record<string, number>): number {
  const ratio = s(scores, "compressionRatio") / (s(scores, "entropy") + 1);
  return clamp(ratio * 10);
}

// ══════════════════════════════════════════════════════════════════════════
// Group C — Statistical Signatures (21–30)
// ══════════════════════════════════════════════════════════════════════════

/**
 * 21. scoreVariance — variance across all 17 core module scores, scaled to 0-100.
 */
export function scoreVariance(scores: Record<string, number>): number {
  const vals = coreScores(scores);
  if (vals.length === 0) return 0;
  const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
  const variance = vals.reduce((sum, v) => sum + (v - mean) ** 2, 0) / vals.length;
  // Scale: max theoretical variance for 0-100 range is 2500 (when half are 0, half are 100)
  // Use a gentler scale so typical values land in 0-100
  return clamp(variance / 25);
}

/**
 * 22. scoreSkewness — skewness of score distribution.
 * AI text tends to be right-skewed (many high scores). Returns 0-100 mapped
 * from -1..+1 skewness range.
 */
export function scoreSkewness(scores: Record<string, number>): number {
  const vals = coreScores(scores);
  const n = vals.length;
  if (n < 3) return 0;
  const mean = vals.reduce((a, b) => a + b, 0) / n;
  const stdDev = Math.sqrt(vals.reduce((sum, v) => sum + (v - mean) ** 2, 0) / n);
  if (stdDev === 0) return 0;
  const skew = (n / ((n - 1) * (n - 2))) *
    vals.reduce((sum, v) => sum + ((v - mean) / stdDev) ** 3, 0);
  // Map skew from [-1, +3] to [0, 100]. AI = right-skewed (positive) → higher.
  return clamp(((skew + 1) / 4) * 100);
}

/**
 * 23. scoreKurtosis — kurtosis of score distribution (excess kurtosis).
 * AI text tends to have high kurtosis (peaked distribution). Mapped to 0-100.
 */
export function scoreKurtosis(scores: Record<string, number>): number {
  const vals = coreScores(scores);
  const n = vals.length;
  if (n < 4) return 0;
  const mean = vals.reduce((a, b) => a + b, 0) / n;
  const stdDev = Math.sqrt(vals.reduce((sum, v) => sum + (v - mean) ** 2, 0) / n);
  if (stdDev === 0) return 0;
  const m4 = vals.reduce((sum, v) => sum + ((v - mean) / stdDev) ** 4, 0) / n;
  // Excess kurtosis = m4 - 3. Typical range [-2, +10]. Map to 0-100.
  const excessKurtosis = m4 - 3;
  return clamp(((excessKurtosis + 2) / 12) * 100);
}

/**
 * 24. topSignalConcentration — what % of total score comes from top 3 metrics.
 * High concentration = a few metrics dominate (suspicious for AI).
 */
export function topSignalConcentration(scores: Record<string, number>): number {
  const vals = coreScores(scores).filter((v) => v > 0);
  if (vals.length === 0) return 0;
  const total = vals.reduce((a, b) => a + b, 0);
  if (total === 0) return 0;
  const sorted = [...vals].sort((a, b) => b - a);
  const top3 = sorted.slice(0, 3).reduce((a, b) => a + b, 0);
  return clamp((top3 / total) * 100);
}

/**
 * 25. weakSignalCount — how many metrics score < 10, scaled to 0-100.
 * More weak signals could mean either very human or very uniform AI.
 */
export function weakSignalCount(scores: Record<string, number>): number {
  const vals = coreScores(scores);
  const count = vals.filter((v) => v < 10).length;
  // Scale: 0 weak signals → 0, all weak → 100
  return clamp((count / vals.length) * 100);
}

/**
 * 26. strongSignalCount — how many metrics score > 50, scaled to 0-100.
 * More strong signals = more AI-like pattern.
 */
export function strongSignalCount(scores: Record<string, number>): number {
  const vals = coreScores(scores);
  const count = vals.filter((v) => v > 50).length;
  return clamp((count / vals.length) * 100);
}

/**
 * 27. scoreRange — max - min across all module scores, scaled to 0-100.
 */
export function scoreRange(scores: Record<string, number>): number {
  const vals = coreScores(scores);
  if (vals.length === 0) return 0;
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  return clamp(max - min);
}

/**
 * 28. scoreMedian — median of all module scores.
 */
export function scoreMedian(scores: Record<string, number>): number {
  const vals = [...coreScores(scores)].sort((a, b) => a - b);
  if (vals.length === 0) return 0;
  const mid = Math.floor(vals.length / 2);
  const median = vals.length % 2 !== 0
    ? vals[mid]
    : (vals[mid - 1] + vals[mid]) / 2;
  return clamp(median);
}

/**
 * 29. scoreIQR — interquartile range, scaled to 0-100.
 */
export function scoreIQR(scores: Record<string, number>): number {
  const vals = [...coreScores(scores)].sort((a, b) => a - b);
  if (vals.length < 4) return 0;
  const q1Idx = Math.floor(vals.length * 0.25);
  const q3Idx = Math.floor(vals.length * 0.75);
  const q1 = vals[q1Idx];
  const q3 = vals[q3Idx];
  return clamp(q3 - q1);
}

/**
 * 30. signalConsistency — 1 if all high-score metrics agree on AI, 0 if mixed.
 * Checks whether metrics that score > 50 are predominantly AI indicators.
 * Returns 0-100 where 100 = fully consistent AI signal, 0 = mixed/contradictory.
 */
export function signalConsistency(scores: Record<string, number>): number {
  const AI_INDICATORS = new Set([
    "burstiness", "perfection", "voice", "transition", "forensics",
    "pattern", "semanticRepetition", "structure", "paraphrase",
    "passiveVoice", "compressionRatio",
  ]);
  const HUMAN_INDICATORS = new Set([
    "vocabulary", "personalization", "depth",
  ]);

  const allIds = [
    "burstiness", "vocabulary", "semanticRepetition", "paragraphBalance",
    "transition", "entropy", "compressionRatio", "zipf", "passiveVoice",
    "perfection", "voice", "perplexity", "depth", "structure",
    "personalization", "paraphrase", "style", "forensics", "pattern",
  ];

  let aiVotes = 0;
  let humanVotes = 0;
  let neutral = 0;

  for (const id of allIds) {
    const val = s(scores, id);
    if (val > 50) {
      if (AI_INDICATORS.has(id)) aiVotes++;
      else if (HUMAN_INDICATORS.has(id)) humanVotes++;
      else neutral++;
    } else if (val < 30) {
      if (AI_INDICATORS.has(id)) humanVotes++; // Low AI signal = human evidence
      else if (HUMAN_INDICATORS.has(id)) aiVotes++; // Low human signal = AI evidence
      else neutral++;
    }
  }

  const total = aiVotes + humanVotes;
  if (total === 0) return 50; // No strong signals → neutral
  const ratio = aiVotes / total;
  return clamp(ratio * 100);
}

// ══════════════════════════════════════════════════════════════════════════
// Registry descriptor — used by registerDerivedMetrics
// ══════════════════════════════════════════════════════════════════════════

export interface DerivedMetricDescriptor {
  id: string;
  fn: (scores: Record<string, number>) => number;
  group: "A" | "B" | "C";
  rationale: string;
}

/** All 30 derived metric descriptors in order. */
export const DERIVED_METRICS: DerivedMetricDescriptor[] = [
  // Group A — Composite Indicators
  { id: "aiLikelihood", fn: aiLikelihood, group: "A", rationale: "Weighted composite of all AI signals (burstiness, perfection, voice, transition, forensics, pattern, etc.). Higher = more AI-like." },
  { id: "humanConfidence", fn: humanConfidence, group: "A", rationale: "Inverse of aiLikelihood. 100 - aiLikelihood." },
  { id: "formalityIndex", fn: formalityIndex, group: "A", rationale: "Combination of perfection (0.4) + voice (0.3) + transition (0.3). Measures formal writing register." },
  { id: "readabilityScore", fn: readabilityScore, group: "A", rationale: "Based on vocabulary diversity (0.5) + inverse structure complexity (0.3) + depth (0.2)." },
  { id: "rhythmRegularity", fn: rhythmRegularity, group: "A", rationale: "Combination of inverse burstiness (0.35) + punctuationRhythm (0.35) + clauseStructure (0.3). Higher = more regular rhythm." },
  { id: "impersonalityScore", fn: impersonalityScore, group: "A", rationale: "Voice (0.4) + inverse personalization (0.35) + perfection (0.25). Higher = more impersonal/AI-like." },
  { id: "structuralRigidity", fn: structuralRigidity, group: "A", rationale: "Structure (0.4) + inverse paragraphBalance (0.3) + clauseStructure (0.3). Higher = more rigid layout." },
  { id: "lexicalRichness", fn: lexicalRichness, group: "A", rationale: "Entropy (0.5) + inverse semanticRepetition (0.3) + vocabulary (0.2). Higher = richer lexicon." },
  { id: "aiPolish", fn: aiPolish, group: "A", rationale: "Perfection (0.4) + transition (0.35) + pattern density (0.25). Measures AI 'polished' output feel." },
  { id: "naturalnessScore", fn: naturalnessScore, group: "A", rationale: "100 - average of top 5 AI signals (perfection, voice, transition, burstiness, forensics). Higher = more human." },

  // Group B — Ratio Metrics
  { id: "transitionToBurstinessRatio", fn: transitionToBurstinessRatio, group: "B", rationale: "transition / (burstiness + 1) scaled ×10. Ratio of transition density to sentence variation." },
  { id: "voiceToPerfectionRatio", fn: voiceToPerfectionRatio, group: "B", rationale: "voice / (perfection + 1) scaled ×10. How much voice signal relative to perfection." },
  { id: "depthToVocabularyRatio", fn: depthToVocabularyRatio, group: "B", rationale: "depth / (vocabulary + 1) scaled ×10. Depth of analysis relative to vocabulary diversity." },
  { id: "patternToLengthRatio", fn: patternToLengthRatio, group: "B", rationale: "pattern score / (text length in hundreds + 1) scaled ×20. Pattern density per unit length." },
  { id: "entropyToZipfRatio", fn: entropyToZipfRatio, group: "B", rationale: "entropy / (zipf + 1) scaled ×10. Information-theoretic entropy vs Zipf conformity." },
  { id: "forensicsToCompositeRatio", fn: forensicsToCompositeRatio, group: "B", rationale: "forensics / (aiLikelihood + 1) scaled ×5. How much forensics contributes vs overall AI signal." },
  { id: "passiveToActiveRatio", fn: passiveToActiveRatio, group: "B", rationale: "passiveVoice / (100 - passiveVoice + 1) scaled ×100. Passive vs active voice balance." },
  { id: "paraphraseToStyleRatio", fn: paraphraseToStyleRatio, group: "B", rationale: "paraphrase / (style + 1) scaled ×10. Paraphrase detection relative to style scoring." },
  { id: "repetitionToVocabularyRatio", fn: repetitionToVocabularyRatio, group: "B", rationale: "semanticRepetition / (vocabulary + 1) scaled ×10. How repetitive the text is relative to vocabulary." },
  { id: "compressionToEntropyRatio", fn: compressionToEntropyRatio, group: "B", rationale: "compressionRatio / (entropy + 1) scaled ×10. Compression efficiency vs information entropy." },

  // Group C — Statistical Signatures
  { id: "scoreVariance", fn: scoreVariance, group: "C", rationale: "Variance across all 17 core module scores, scaled /25. Measures score dispersion." },
  { id: "scoreSkewness", fn: scoreSkewness, group: "C", rationale: "Skewness of score distribution. AI text is right-skewed (many high scores). Mapped from [-1,+3] to 0-100." },
  { id: "scoreKurtosis", fn: scoreKurtosis, group: "C", rationale: "Excess kurtosis of score distribution. AI text has high kurtosis (peaked). Mapped from [-2,+10] to 0-100." },
  { id: "topSignalConcentration", fn: topSignalConcentration, group: "C", rationale: "% of total score from top 3 metrics. High concentration = few metrics dominate (suspicious)." },
  { id: "weakSignalCount", fn: weakSignalCount, group: "C", rationale: "% of metrics scoring < 10. Scaled to 0-100. Many weak signals may indicate human or uniform AI." },
  { id: "strongSignalCount", fn: strongSignalCount, group: "C", rationale: "% of metrics scoring > 50. Scaled to 0-100. More strong signals = more AI-like." },
  { id: "scoreRange", fn: scoreRange, group: "C", rationale: "Max - min across all core module scores. Measures overall score spread." },
  { id: "scoreMedian", fn: scoreMedian, group: "C", rationale: "Median of all core module scores. Central tendency of the score distribution." },
  { id: "scoreIQR", fn: scoreIQR, group: "C", rationale: "Interquartile range (Q3 - Q1) of core scores. Robust measure of spread." },
  { id: "signalConsistency", fn: signalConsistency, group: "C", rationale: "100 if all high-score metrics agree on AI, 0 if mixed. Measures coherence of signals." },
];

/** Compute all 30 derived metrics at once. Returns id→value map. */
export function computeAllDerivedMetrics(
  scores: Record<string, number>,
): Record<string, number> {
  const result: Record<string, number> = {};
  for (const desc of DERIVED_METRICS) {
    result[desc.id] = desc.fn(scores);
  }
  return result;
}