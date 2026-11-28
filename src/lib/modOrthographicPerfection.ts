/**
 * Module Orthographic Perfection (Turing Test insight)
 *
 * Jones & Bergen (2025) — "Large Language Models Pass the Turing Test"
 * Finding: 27% of interrogators cited "linguistic style" as their primary reason.
 * The winning PERSONA prompt deliberately omitted periods and apostrophes.
 * Humans make typos, use informal contractions, and have inconsistent punctuation.
 *
 * This module detects the ABSENCE of human imperfections:
 * - Perfect contractions in English (AI always writes "don't", "it's" — never "dont", "its")
 * - Missing informal contractions in French ("du coup" missing, "c'est" always perfect)
 * - Zero-typo signal: no common confusions (a/à, ou/où, their/there, etc.)
 * - Overly consistent punctuation at sentence boundaries
 *
 * Sprint T — Turing Test Insights
 */

import type { AnalysisModule, AnalysisContext, AnalysisModuleResult } from "./AnalysisModule";
import { clampScore as clamp } from "./utils";
import { knowledge } from "./knowledge/registry";
import { detectLanguage as centralizedDetectLanguage } from "./languageDetect";

// ── English contraction patterns ──
const EN_CONTRACTIONS = /\b(can't|won't|don't|doesn't|didn't|isn't|aren't|wasn't|weren't|hasn't|haven't|hadn't|wouldn't|couldn't|shouldn't|it's|I'm|you're|he's|she's|we're|they're|I've|you've|we've|they've|I'd|you'd|he'd|she'd|we'd|they'd|I'll|you'll|he'll|she'll|we'll|they'll|let's|that's|who's|what's|where's|when's|why's|how's)\b/gi;

// ── French apostrophe patterns (correct usage) ──
const FR_APOSTROPHE = /\b(?:l'|d'|n'|s'|m'|t'|qu'|j'|c')\w+/gi;

// ── Common French typo sites (a/à, ou/où, etc.) — if these are 100% correct, suspicious
const FR_CONFUSION_CORRECT = /\b(?:à\s+(?:la|le|les|l'|une|un|ce|cet|cette|quelqu'|peu|peu\?)|où\s+(?:est|sont|vas|allez|veulent|sera|était))\b/gi;

// ── Common English typo sites (their/there/they're, your/you're, its/it's) — if 100% correct usage
const EN_THEIR_THERE = /\b(?:their|there|they're)\b/gi;
const EN_YOUR_YOURE = /\b(?:your|you're)\b/gi;
const EN_ITS_ITS = /\b(?:its|it's)\b/gi;

// ── Sentence-ending punctuation consistency ──
const SENTENCE_ENDS = /[.!?]$/gm;

// ── Informal markers that indicate human writing ──
const INFORMAL_EN = /\b(gonna|wanna|gotta|kinda|sorta|dunno|coulda|shoulda|woulda|ain't|yep|nope|lol|btw|imo|imho|ngl|frfr|tbh|rn)\b/gi;
const INFORMAL_FR = /\b(bah|ben|du coup|genre|truc|ouais|franchement|carrément|pis|bof|tkt|ok|mdr|ptdr|chui|j'suis|c'est vrai que|en vrai)\b/gi;

// Detect missing sentence-ending punctuation (run-on sentences = human signal)
const RUN_ON_PATTERN = /\b\w\s+\w\s+\w\s+\w\s+\w[.!?\s]$/gm;

export const orthographicPerfectionModule: AnalysisModule = {
  id: "orthographicPerfection",
  label: "Perfection orthographique",
  weight: knowledge.weight("orthographicPerfection"),

  execute(text: string, ctx: AnalysisContext): AnalysisModuleResult {
    const { sentences, words } = ctx;
    if (sentences.length === 0 || words.length < 50) return { score: 0 };

    // Arabic: orthography is complex, use a reasonable default score
    if (centralizedDetectLanguage(text).language === "ar") {
      return { score: clamp(40) };
    }

    const multiplier = knowledge.multiplier("orthographicPerfection");

    // ── 1. English contraction consistency ──
    // Count contractions used correctly vs total opportunities
    const contractionMatches = text.match(EN_CONTRACTIONS) || [];
    const contractionRate = contractionMatches.length / Math.max(1, words.length);

    // If text has English markers, check contraction consistency
    const isEnglish = detectLanguage(text, words);
    let contractionScore = 50; // neutral

    if (isEnglish === "en" && words.length > 100) {
      // AI almost always uses perfect contractions. Humans sometimes omit apostrophes.
      // If contraction rate is high AND text is long → more AI-like
      if (contractionRate > 0.015) {
        // Check for missing apostrophes (e.g. "dont" instead of "don't")
        const missingApostrophes = countMissingApostrophesEN(text);
        // High contraction rate + zero missing apostrophes = very AI
        if (missingApostrophes === 0) {
          contractionScore = clamp(70 + contractionRate * 200);
        } else {
          contractionScore = clamp(40 + contractionRate * 100 - missingApostrophes * 15);
        }
      }
    }

    // ── 2. French apostrophe consistency ──
    let frApostropheScore = 50;
    if (isEnglish === "fr" && words.length > 100) {
      const frMatches = text.match(FR_APOSTROPHE) || [];
      const frRate = frMatches.length / words.length;
      // Check for informal omission patterns (e.g. "jai" instead of "j'ai")
      const frMissing = countMissingApostrophesFR(text);
      if (frRate > 0.02 && frMissing === 0) {
        frApostropheScore = clamp(65 + frRate * 300);
      } else if (frMissing > 0) {
        frApostropheScore = clamp(30 - frMissing * 10);
      }
    }

    // ── 3. Informal marker presence (human signal) ──
    const informalEN = (text.match(INFORMAL_EN) || []).length;
    const informalFR = (text.match(INFORMAL_FR) || []).length;
    const informalTotal = informalEN + informalFR;
    const informalDensity = informalTotal / Math.max(1, words.length);

    // High informal density = human. Zero = slightly AI
    const informalScore = informalTotal === 0
      ? clamp(60)  // No informality at all is a mild signal
      : clamp(100 - informalDensity * 800);

    // ── 4. Punctuation at sentence endings ──
    let punctScore = 50;
    const sentencesEndingProperly = sentences.filter(s => /[.!?]$/.test(s.trim())).length;
    const properPunctRate = sentencesEndingProperly / sentences.length;

    // 100% proper punctuation on every sentence = slightly AI
    if (properPunctRate > 0.95 && sentences.length > 5) {
      punctScore = clamp(55 + (properPunctRate - 0.95) * 500);
    }

    // ── Composite ──
    const langScore = isEnglish === "en" ? contractionScore : frApostropheScore;
    const composite = (langScore * 0.40 + informalScore * 0.35 + punctScore * 0.25);
    const score = clamp(composite);

    return {
      score,
      data: {
        language: isEnglish,
        contractionRate: Math.round(contractionRate * 1000) / 1000,
        informalCount: informalTotal,
        informalDensity: Math.round(informalDensity * 1000) / 1000,
        properPunctRate: Math.round(properPunctRate * 1000) / 1000,
        sentenceCount: sentences.length,
      },
    };
  },
};

// ── Helpers ──

function detectLanguage(text: string, words: string[]): "fr" | "en" | "mixed" {
  const frMarkers = (text.match(/\b(le|la|les|un|une|des|de|du|et|est|dans|pour|sur|pas|que|qui|par|avec|son|sa|ses|ce|cette|ces|ont|été|aux|plus|aussi)\b/gi) || []).length;
  const enMarkers = (text.match(/\b(the|a|an|is|are|was|were|in|of|to|and|for|with|that|this|it|on|not|be|have|has|had|but|from|or)\b/gi) || []).length;
  const total = frMarkers + enMarkers;
  if (total === 0) return "en";
  if (frMarkers / total > 0.7) return "fr";
  if (enMarkers / total > 0.7) return "en";
  return "mixed";
}

function countMissingApostrophesEN(text: string): number {
  // Common missing apostrophe patterns in informal English
  const patterns = [
    /\bdont\b/gi,       // don't
    /\bim\b(?!\.)/gi,   // I'm (not followed by period)
    /\byoure\b/gi,       // you're
    /\btheyre\b/gi,     // they're
    /\bweve\b/gi,       // we've
    /\bive\b/gi,        // I've
    /\bcant\b/gi,       // can't
    /\bwont\b/gi,       // won't
    /\bwouldnt\b/gi,    // wouldn't
    /\bcouldnt\b/gi,    // couldn't
    /\bshouldnt\b/gi,   // shouldn't
    /\bdoesnt\b/gi,     // doesn't
    /\bdidnt\b/gi,      // didn't
    /\bwasnt\b/gi,      // wasn't
    /\barent\b/gi,      // aren't
    /\bisnt\b/gi,       // isn't
    /\bhes\b/gi,        // he's
    /\bshes\b/gi,       // she's
    /\bwhos\b/gi,       // who's
    /\bwhats\b/gi,      // what's
    /\blets\b/gi,       // let's
    /\btheres\b/gi,     // there's
  ];
  let count = 0;
  for (const re of patterns) {
    re.lastIndex = 0;
    const matches = text.match(re);
    if (matches) count += matches.length;
  }
  return count;
}

function countMissingApostrophesFR(text: string): number {
  // Common missing apostrophe patterns in informal French
  const patterns = [
    /\b[jc]ai\b/g,      // j'ai, c'ai (missing apostrophe)
    /\b[jc]est\b/g,     // j'est (common mistake)
    /\btu es\b/g,       // t'es
    /\bcest\b(?!\s+à|qu)/gi,  // c'est without apostrophe (not "c'est à dire")
    /\b[jc]suis\b/g,    // j'suis
  ];
  let count = 0;
  for (const re of patterns) {
    re.lastIndex = 0;
    const matches = text.match(re);
    if (matches) count += matches.length;
  }
  return count;
}