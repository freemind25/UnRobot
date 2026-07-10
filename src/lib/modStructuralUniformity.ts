/**
 * Module Structural Uniformity (Uniformité structurelle)
 *
 * Complément de structuralRichness — analyse l'uniformité de la mise en forme
 * d'un texte pour détecter un signal IA. L'IA génère des textes avec une
 * structure très régulière : paragraphes de longueur similaire, titres
 * espacés régulièrement, pas de variations inattendues.
 *
 * Différence avec structuralRichness :
 * - structuralRichness = ABSENCE d'éléments structurels (pas de listes, tableaux…)
 * - structuralUniformity = RÉGULARITÉ de la structure existante (CV bas, espacement régulier)
 *
 * Ce module est observation-only (weight=0) en attente de calibration sur le
 * corpus étendu avec métadonnées ODL.
 *
 * Sprint T+1 — Structural Analysis
 */

import type { AnalysisModule, AnalysisContext, AnalysisModuleResult } from "./AnalysisModule";
import { clampScore as clamp } from "./utils";

// ── Patterns ──

const HEADING_RE = /^(#{1,6})\s+.+/gm;
const BULLET_RE = /^\s*[-*]\s+/gm;
const NUMBERED_LIST_RE = /^\s*\d+[.)]\s+/gm;
const TABLE_ROW_RE = /^\s*\|.+?\|\s*$/gm;
const TABLE_SEP_RE = /^\s*\|[\s\-:|]+\|\s*$/gm;
const LATEX_RE = /\$\$[\s\S]+?\$\$|\$[^$\n]+?\$/g;
const PARAGRAPH_SPLIT_RE = /\n\s*\n/;

export const structuralUniformityModule: AnalysisModule = {
  id: "structuralUniformity",
  label: "Uniformité structurelle",
  weight: 0, // observation-only — activer après calibration

  execute(text: string, ctx: AnalysisContext): AnalysisModuleResult {
    const { words } = ctx;
    if (words.length < 50) return { score: 0 };

    // ── 1. Paragraph length uniformity (primary signal) ──
    const paragraphs = text
      .split(PARAGRAPH_SPLIT_RE)
      .map(p => p.trim())
      .filter(p => p.length > 0 && !p.startsWith("#"));

    const paraLengths = paragraphs.map(p => p.split(/\s+/).length);
    const paraCount = paraLengths.length;

    let paraCV = 0;
    if (paraCount >= 3) {
      const avg = paraLengths.reduce((a, b) => a + b, 0) / paraCount;
      if (avg > 0) {
        const variance = paraLengths.reduce((a, b) => a + Math.pow(b - avg, 2), 0) / paraCount;
        paraCV = Math.sqrt(variance) / avg;
      }
    }

    // ── 2. Heading spacing regularity ──
    const headingMatches = text.match(HEADING_RE) || [];
    const headingPositions: number[] = [];
    let searchFrom = 0;
    const headingReNoGlobal = /^(#{1,6})\s+.+/m;
    while (searchFrom < text.length) {
      const sub = text.substring(searchFrom);
      const m = sub.match(headingReNoGlobal);
      if (!m) break;
      headingPositions.push(searchFrom + m.index);
      searchFrom += m.index + m[0].length;
    }

    // Gaps between consecutive headings
    let headingGapCV = 0;
    if (headingPositions.length >= 3) {
      const gaps: number[] = [];
      for (let i = 1; i < headingPositions.length; i++) {
        gaps.push(headingPositions[i] - headingPositions[i - 1]);
      }
      const avgGap = gaps.reduce((a, b) => a + b, 0) / gaps.length;
      if (avgGap > 0) {
        const gapVariance = gaps.reduce((a, b) => a + Math.pow(b - avgGap, 2), 0) / gaps.length;
        headingGapCV = Math.sqrt(gapVariance) / avgGap;
      }
    }

    // ── 3. Sentence length uniformity within paragraphs ──
    // AI tends to produce sentences of very similar length within paragraphs
    const sentenceLengthCVs: number[] = [];
    for (const para of paragraphs) {
      const sents = para.split(/[.!?]+/).filter(s => s.trim().length > 0);
      if (sents.length < 3) continue;
      const lengths = sents.map(s => s.trim().split(/\s+/).length);
      const avg = lengths.reduce((a, b) => a + b, 0) / lengths.length;
      if (avg > 0) {
        const v = lengths.reduce((a, b) => a + Math.pow(b - avg, 2), 0) / lengths.length;
        sentenceLengthCVs.push(Math.sqrt(v) / avg);
      }
    }
    const avgSentenceCV = sentenceLengthCVs.length > 0
      ? sentenceLengthCVs.reduce((a, b) => a + b, 0) / sentenceLengthCVs.length
      : 0;

    // ── 4. Structural element distribution ──
    const bulletCount = (text.match(BULLET_RE) || []).length;
    const numberedListCount = (text.match(NUMBERED_LIST_RE) || []).length;
    const tableRows = (text.match(TABLE_ROW_RE) || []).length;
    const tableSepRows = (text.match(TABLE_SEP_RE) || []).length;
    const formulaCount = (text.match(LATEX_RE) || []).length;

    // ── 5. Compute AI signal ──
    // Calibrated on 3,665 entries (1,815 AI + 1,849 human).
    // Key finding: paraCV is INVERTED — AI text has HIGHER CV (0.595)
    // than human text (0.071) because human corpus comes from digitized
    // books/PDFs with very uniform paragraph lengths.
    // sentCV direction is correct: AI (0.424) < Human (0.546).
    let aiPoints = 0;

    // Paragraph CV (main signal — HIGH paraCV = AI)
    // AI mean=0.595, Human mean=0.071, Cohen's d=1.720
    if (paraCV > 0 && paraCV > 0.5) aiPoints += 30;      // Very high CV = AI
    else if (paraCV > 0.3) aiPoints += 15;               // Moderately high = somewhat AI
    else if (paraCV > 0 && paraCV < 0.1) aiPoints -= 10;  // Very uniform = human (digitized text)

    // Heading gap CV (keep original direction — uniform gaps = AI)
    if (headingGapCV > 0 && headingGapCV < 0.2) aiPoints += 15;
    else if (headingGapCV < 0.4) aiPoints += 8;

    // Sentence length CV (correct direction: LOW CV = AI)
    // AI mean=0.424, Human mean=0.546, Cohen's d=0.648
    if (avgSentenceCV > 0 && avgSentenceCV < 0.3) aiPoints += 20;
    else if (avgSentenceCV < 0.45) aiPoints += 10;

    // Bonus: completely flat structure (no headings, no lists, no tables, no formulas)
    const hasStructure = headingMatches.length > 0 || bulletCount > 0 ||
      numberedListCount > 0 || tableRows > 0 || formulaCount > 0;
    if (!hasStructure && paraCount > 4) aiPoints += 15;

    // Penalty: diverse structural elements reduce AI signal
    const elementTypes = [
      headingMatches.length > 0 ? 1 : 0,
      bulletCount > 0 ? 1 : 0,
      numberedListCount > 0 ? 1 : 0,
      (tableRows - tableSepRows) > 2 ? 1 : 0,
      formulaCount > 0 ? 1 : 0,
    ].reduce((a, b) => a + b, 0);
    if (elementTypes >= 3) aiPoints -= 10;

    const score = clamp(aiPoints);

    return {
      score,
      data: {
        paragraphCV: Math.round(paraCV * 1000) / 1000,
        headingGapCV: Math.round(headingGapCV * 1000) / 1000,
        sentenceLengthCV: Math.round(avgSentenceCV * 1000) / 1000,
        paragraphCount: paraCount,
        headingCount: headingMatches.length,
        elementTypes,
        hasAnyStructure: hasStructure,
      },
    };
  },
};