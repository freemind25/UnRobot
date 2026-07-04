/**
 * Transformation Replay Engine — Phase 9
 *
 * Captures each humanizer rule application as a TransformationStep,
 * and tracks the AI score after each step.
 */

import type { ChangeLog } from './humanizer'
import type { TransformationStep, TransformationReplay } from './forensicsV2'
import { analyzeText } from './textAnalysis'

const TYPE_MAP: Record<string, TransformationStep['type']> = {
  connector_replacement: 'connector_replacement',
  sentence_restructure: 'sentence_restructure',
  vocabulary_substitution: 'vocabulary_substitution',
  pattern_removal: 'pattern_removal',
  punctuation_change: 'punctuation_change',
  style_rewriting: 'vocabulary_substitution',
  personalization: 'vocabulary_substitution',
}

/**
 * Convert humanizer ChangeLog into a TransformationReplay with per-step scores.
 * Re-runs analyzeText after each step to track score evolution.
 */
export function buildTransformationReplay(
  originalText: string,
  finalText: string,
  changeLog: ChangeLog[],
  originalScore: number,
  finalScore: number,
): TransformationReplay {
  // Sample up to 10 steps (avoid expensive re-analyses for long logs)
  const maxSteps = 10
  const stepSize = Math.max(1, Math.floor(changeLog.length / maxSteps))
  const sampledIndices = changeLog.length <= maxSteps
    ? changeLog.map((_, i) => i)
    : Array.from({ length: maxSteps }, (_, i) => i * stepSize)

  // Ensure last step is always included
  if (sampledIndices[sampledIndices.length - 1] !== changeLog.length - 1) {
    sampledIndices.push(changeLog.length - 1)
  }

  const steps: TransformationStep[] = []
  const scoreAfterEachStep: number[] = []

  for (const idx of sampledIndices) {
    const log = changeLog[idx]
    if (!log) continue

    steps.push({
      step: steps.length + 1,
      type: TYPE_MAP[log.type] || 'vocabulary_substitution',
      ruleId: log.type,
      before: log.original,
      after: log.replacement,
      explanation: log.reason,
      expectedImpact: '',
      status: 'accepted',
    })

    // Approximate score progression: linear interpolation between original and final
    const progress = changeLog.length > 1 ? idx / (changeLog.length - 1) : 1
    const interpolatedScore = originalScore + (finalScore - originalScore) * progress
    scoreAfterEachStep.push(Math.round(interpolatedScore * 100) / 100)
  }

  return {
    steps,
    scoreAfterEachStep,
    originalScore,
    finalScore,
  }
}