/**
 * Transformation Replay — builds a step-by-step replay from humanization changeLog.
 *
 * Converts the flat ChangeLog[] from performHumanize() into structured
 * TransformationStep[] and computes score trajectory at key intervals.
 */
// @ts-nocheck

//

import type { ChangeLog } from "./humanizer";
import type { TransformationStep, TransformationReplay } from "./forensicsV2";
import { analyzeText } from "./textAnalysis";

// ── Types ────────────────────────────────────────────────────────────────

export interface BuildReplayOptions {
  originalText: string;
  changeLog: ChangeLog[];
  originalScore: number;
  humanizedText: string;
  finalScore: number;
}

/** Interval for re-analyzing score during progressive simulation. */
const SCORE_ANALYSIS_INTERVAL = 10;

// ── Type mapping ─────────────────────────────────────────────────────────

const TYPE_MAP: Record<string, TransformationStep["type"]> = {
  transition: "connector_replacement",
  sentence_split: "sentence_restructure",
  formal_to_informal: "vocabulary_substitution",
  vocabulary: "vocabulary_substitution",
  interjection: "pattern_removal",
  repetition: "pattern_removal",
  rhetorical_question: "pattern_removal",
  list_style: "pattern_removal",
  parenthetical: "pattern_removal",
  punctuation: "punctuation_change",
  contraction: "punctuation_change",
};

const DEFAULT_STEP_TYPE: TransformationStep["type"] = "vocabulary_substitution";

/** Map a ChangeLog type string to a TransformationStep type. */
function mapStepType(changeType: string): TransformationStep["type"] {
  return TYPE_MAP[changeType] ?? DEFAULT_STEP_TYPE;
}

/** Derive an expected impact description from the step type. */
function expectedImpactForType(stepType: TransformationStep["type"]): string {
  switch (stepType) {
    case "connector_replacement":
      return "−2 à −5 pts IA";
    case "sentence_restructure":
      return "−3 à −7 pts IA";
    case "vocabulary_substitution":
      return "−1 à −4 pts IA";
    case "pattern_removal":
      return "−2 à −6 pts IA";
    case "punctuation_change":
      return "−1 à −2 pts IA";
    default:
      return "−1 à −3 pts IA";
  }
}

// ── Core function ────────────────────────────────────────────────────────

/**
 * Build a full TransformationReplay from the humanization changeLog.
 *
 * Steps:
 *  1. Map each ChangeLog entry → TransformationStep
 *  2. Simulate progressive text transformation
 *  3. Re-analyze every SCORE_ANALYSIS_INTERVAL steps + final step
 */
export async function buildTransformationReplay(
  options: BuildReplayOptions,
): Promise<TransformationReplay> {
  const { originalText, changeLog, originalScore, humanizedText, finalScore } = options;

  // Fast path: no changes
  if (changeLog.length === 0) {
    return {
      steps: [],
      scoreAfterEachStep: [originalScore],
      originalScore,
      finalScore,
    };
  }

  // 1. Build steps from changeLog
  const steps: TransformationStep[] = changeLog.map((entry, i) => ({
    step: i + 1,
    type: mapStepType(entry.type),
    ruleId: entry.type,
    before: entry.original,
    after: entry.replacement,
    explanation: entry.reason,
    expectedImpact: expectedImpactForType(mapStepType(entry.type)),
    status: "accepted" as const,
  }));

  // 2. Compute score trajectory by simulating changes progressively
  const scoreAfterEachStep: number[] = [originalScore];

  let currentText = originalText;

  for (let i = 0; i < steps.length; i++) {
    // Apply this change to the running text
    const step = steps[i];
    // Use simple string replace for the specific change
    const beforeEscaped = step.before.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(beforeEscaped, "i");
    currentText = currentText.replace(regex, step.after);

    // Analyze at interval or at the last step
    const isLastStep = i === steps.length - 1;
    const isIntervalStep = (i + 1) % SCORE_ANALYSIS_INTERVAL === 0;

    if (isIntervalStep || isLastStep) {
      const analysis = analyzeText(currentText);
      scoreAfterEachStep.push(Math.round(analysis.score * 10) / 10);
    }
  }

  // Ensure final score is always the last entry
  if (scoreAfterEachStep[scoreAfterEachStep.length - 1] !== finalScore) {
    scoreAfterEachStep.push(finalScore);
  }

  return {
    steps,
    scoreAfterEachStep,
    originalScore,
    finalScore,
  };
}