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
 * Calibré sur 3 665 entrées (1 815 IA + 1 849 humain) du corpus v3.
 * Cohen's d = 1.817, F1 = 0.878 au seuil 20.
 * Les seuils sont configurés dans METRIC_CONFIGS (metrics.ts).
 *
 * Sprint T+1 — Structural Analysis
 */

import type { AnalysisModule, AnalysisContext, AnalysisModuleResult } from "./AnalysisModule";
import { clampScore as clamp } from "./utils";
import { METRIC_CONFIGS } from "./knowledge/metrics";

// ── Seuils calibrés (source de vérité = METRIC_CONFIGS) ──
const CFG = METRIC_CONFIGS.structuralUniformity;
const THR = CFG?.thresholds ?? {};
const PAR = CFG?.params ?? {};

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
  weight: 0.04, // calibré — Cohen's d=1.817, F1=0.878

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
      // match() sans /g renseigne toujours index pour un match reussi.
      const matchIndex = m.index as number;
      headingPositions.push(searchFrom + matchIndex);
      searchFrom += matchIndex + m[0].length;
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
    // Seuils calibrés sur 3 665 entrées — voir METRIC_CONFIGS.structuralUniformity
    let aiPoints = 0;

    // Paragraph CV (signal principal — CV ÉLEVÉ = IA)
    // AI mean=0.595, Human mean=0.071, Cohen's d=1.720
    const paraCVHigh = (THR.paraCVHigh as number) ?? 0.5;
    const paraCVMid = (THR.paraCVMid as number) ?? 0.3;
    const paraCVLow = (THR.paraCVLow as number) ?? 0.1;
    if (paraCV > 0 && paraCV > paraCVHigh) aiPoints += 30;
    else if (paraCV > paraCVMid) aiPoints += 15;
    else if (paraCV > 0 && paraCV < paraCVLow) aiPoints -= 10;

    // Heading gap CV (gaps uniformes = IA)
    const hGapLow = (THR.headingGapCVLow as number) ?? 0.2;
    const hGapMid = (THR.headingGapCVMid as number) ?? 0.4;
    if (headingGapCV > 0 && headingGapCV < hGapLow) aiPoints += 15;
    else if (headingGapCV < hGapMid) aiPoints += 8;

    // Sentence length CV (CV FAIBLE = IA)
    // AI mean=0.424, Human mean=0.546, Cohen's d=0.648
    const sCVLow = (THR.sentCVLow as number) ?? 0.3;
    const sCVMid = (THR.sentCVMid as number) ?? 0.45;
    if (avgSentenceCV > 0 && avgSentenceCV < sCVLow) aiPoints += 20;
    else if (avgSentenceCV < sCVMid) aiPoints += 10;

    // Bonus : structure plate (pas de titres, listes, tableaux, formules)
    const flatMin = (PAR.flatStructureMinParas as number) ?? 4;
    const flatBonus = (PAR.flatStructureBonus as number) ?? 15;
    const hasStructure = headingMatches.length > 0 || bulletCount > 0 ||
      numberedListCount > 0 || tableRows > 0 || formulaCount > 0;
    if (!hasStructure && paraCount > flatMin) aiPoints += flatBonus;

    // Pénalité : éléments structurels diversifiés réduisent le signal IA
    const diversePenalty = (PAR.diverseElementPenalty as number) ?? 10;
    const minTypes = (PAR.minElementTypesForPenalty as number) ?? 3;
    const elementTypes = [
      headingMatches.length > 0 ? 1 : 0,
      bulletCount > 0 ? 1 : 0,
      numberedListCount > 0 ? 1 : 0,
      (tableRows - tableSepRows) > 2 ? 1 : 0,
      formulaCount > 0 ? 1 : 0,
    ].reduce((a, b) => a + b, 0);
    if (elementTypes >= minTypes) aiPoints -= diversePenalty;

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