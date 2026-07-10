/**
 * Module Question Avoidance (Turing Test insight)
 *
 * Jones & Bergen (2025) — "Large Language Models Pass the Turing Test"
 * Finding: AI systems rarely ask questions back to the interrogator.
 * "Question handling" was the #2 most accurate detection strategy.
 * Interrogators who noted "Witness B always asks questions back" were highly accurate.
 *
 * This module scores texts based on the ABSENCE of interrogative sentences
 * in contexts where a human would naturally ask questions (opinion, persuasive,
 * conversational, or analytical text > 300 words).
 *
 * Sprint T — Turing Test Insights
 */

import type { AnalysisModule, AnalysisContext, AnalysisModuleResult } from "./AnalysisModule";
import { clampScore as clamp } from "./utils";
import { knowledge } from "./knowledge/registry";
import { detectLanguage } from "./languageDetect";
import { AR_INTERROGATIVE_START_RE, AR_RHETORICAL_RE } from "./knowledge/arabic-constants";

// Regex patterns for question detection
const QUESTION_MARK_RE = /\?/g;
const INTERROGATIVE_START_FR = /^(?:est-ce|qu'est|qu'est-ce|comment|pourquoi|quel(?:le)?s?|qui|où|quand|c'est quoi|tu sais|vous savez)\b/i;
const INTERROGATIVE_START_EN = /^(?:is|are|do|does|did|can|could|would|will|should|what|how|why|when|where|who|isn't|aren't|don't|doesn't|didn't|won't|can't|couldn't|wouldn't|shouldn't)\b/i;
const INTERROGATIVE_START_RE = /^(?:est-ce|qu'est|comment|pourquoi|quel|qui|où|quand|c'est quoi|is|are|do|does|did|can|could|would|will|should|what|how|why|when|where|who)\b/i;

// Rhetorical question patterns (don't count as genuine questions)
const RHETORICAL_FR = /\b(pourquoi est-ce (?:important|nécessaire|essentiel)|qu'est-ce qui (?:rend|fait|motif))\b/gi;
const RHETORICAL_EN = /\b(why is it (?:important|necessary|essential)|what (?:makes|drives|leads))\b/gi;

export const questionAvoidanceModule: AnalysisModule = {
  id: "questionAvoidance",
  label: "Évitement des questions",
  weight: knowledge.weight("questionAvoidance"),

  execute(text: string, ctx: AnalysisContext): AnalysisModuleResult {
    const { sentences } = ctx;
    const wordCount = ctx.words.length;

    // Skip short texts (< 100 words) — not enough signal
    if (wordCount < 100) return { score: 0 };

    const multiplier = knowledge.multiplier("questionAvoidance");
    const minSentences = knowledge.param("questionAvoidance", "minSentences") || 5;
    const isArabic = detectLanguage(text).language === "ar";

    // Count total interrogative sentences
    let questionCount = 0;
    let rhetoricalCount = 0;

    for (const s of sentences) {
      const trimmed = s.trim();
      if (!trimmed) continue;

      const hasQuestionMark = /\?$/.test(trimmed) || (isArabic && /؟$/.test(trimmed));
      const hasInterrogativeStart = isArabic
        ? AR_INTERROGATIVE_START_RE.test(trimmed)
        : INTERROGATIVE_START_RE.test(trimmed);
      const hasRhetorical = isArabic
        ? AR_RHETORICAL_RE.test(trimmed)
        : (RHETORICAL_FR.test(trimmed) || RHETORICAL_EN.test(trimmed));

      if (hasRhetorical) rhetoricalCount++;

      if (hasQuestionMark || hasInterrogativeStart) {
        if (!hasRhetorical) {
          questionCount++;
        }
      }
    }

    // Skip very short texts with few sentences
    if (sentences.length < minSentences) return { score: 0 };

    const questionRate = questionCount / sentences.length;
    const rhetoricalRate = rhetoricalCount / sentences.length;

    // Scoring: 0 questions = max AI score
    // Even 1 question in 10+ sentences is a strong human signal
    // Rhetorical questions only are actually a slight AI signal (AI loves "Why is this important?")

    let score: number;
    if (questionCount === 0) {
      // No genuine questions at all — strong AI signal
      // But tempered by text length (longer texts should have more questions)
      const expectedMin = wordCount > 500 ? 0.05 : 0.02;
      const deficit = expectedMin - questionRate;
      score = clamp(deficit * multiplier);
    } else if (questionRate < 0.02) {
      // Very few questions — moderate AI signal
      score = clamp(80 - questionRate * multiplier);
    } else {
      // Sufficient questions — low AI score
      score = clamp(40 - questionRate * 500);
    }

    // Rhetorical-only pattern: if only rhetorical questions, that's an AI signal
    if (rhetoricalCount > 0 && questionCount === 0 && rhetoricalRate > 0.03) {
      score = clamp(score + 15);
    }

    return {
      score,
      data: {
        questionCount,
        questionRate: Math.round(questionRate * 1000) / 1000,
        rhetoricalCount,
        rhetoricalRate: Math.round(rhetoricalRate * 1000) / 1000,
        sentenceCount: sentences.length,
        wordCount,
      },
    };
  },
};