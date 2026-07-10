/**
 * Module Structural Richness (Richesse structurelle)
 *
 * Mesure la diversité des éléments structurels dans un texte formaté.
 * L'IA génère des textes presque exclusivement composés de paragraphes
 * uniformes, sans listes, tableaux, formules, ni hiérarchie de titres complexe.
 *
 * Signaux analysés (à partir du texte brut) :
 * - Profondeur de la hiérarchie de titres (nombre de niveaux ## distincts)
 * - Ratio titres/paragraphes
 * - Présence de listes (puces, numérotées)
 * - Présence de tableaux (lignes avec |)
 * - Présence de formules (LaTeX $...$)
 * - Coefficient de variation des longueurs de paragraphes
 *
 * NOTE : Ce module est initialement observation-only (weight=0).
 * Pour l'activer dans le score composite :
 * 1. Augmenter sa weight dans metrics.ts (suggéré : 0.02)
 * 2. Réduire une autre métrique de 0.02 pour maintenir sum=1.0
 * 3. Retirer le filtre dans textAnalysis.ts (ajouter au weightedSubScores)
 * 4. Ajouter aux DEFAULT_WEIGHTS et profils dans modeWeights.ts
 *
 * Calibration : les seuils ont été établis via OpenDataLoader sur le corpus
 * S-001/S-003 (voir scripts/corpus-acquisition/fetch-pdf-opendataloader.py
 * et datasets/v3/S-{NNN}-opendataloader-structure.json).
 */

import type { AnalysisModule, AnalysisContext, AnalysisModuleResult } from "./AnalysisModule";
import { clampScore as clamp } from "./utils";
import { knowledge } from "./knowledge/registry";

// ── Patterns de détection ──

/** Titres Markdown : # Titre, ## Sous-titre, etc. */
const HEADING_RE = /^(#{1,6})\s+.+/gm;

/** Listes à puces : - item, * item */
const BULLET_RE = /^\s*[-*]\s+/gm;

/** Listes numérotées : 1. item, 2. item, etc. */
const NUMBERED_LIST_RE = /^\s*\d+[.)]\s+/gm;

/** Tableaux Markdown : lignes contenant | */
const TABLE_ROW_RE = /^\s*\|.+?\|\s*$/gm;

/** Formules LaTeX inline $...$ ou bloc $$...$$ */
const LATEX_RE = /\$\$[\s\S]+?\$\$|\$[^$\n]+?\$/g;

/** Séparateur de paragraphes */
const PARAGRAPH_SPLIT_RE = /\n\s*\n/;

/** Ligne de tableau séparateur (|---|---|) */
const TABLE_SEP_RE = /^\s*\|[\s\-:|]+\|\s*$/gm;


export const structuralRichnessModule: AnalysisModule = {
  id: "structuralRichness",
  label: "Richesse structurelle",
  weight: knowledge.weight("structuralRichness"), // 0 (observation-only)

  execute(text: string, ctx: AnalysisContext): AnalysisModuleResult {
    const { sentences, words } = ctx;
    if (words.length < 30) return { score: 0 };

    // ── 1. Heading hierarchy depth ──
    const headingMatches = text.match(HEADING_RE) || [];
    const headingLevels = new Set<number>();
    for (const h of headingMatches) {
      const match = h.match(/^(#{1,6})\s/);
      if (match) headingLevels.add(match[1].length);
    }
    const headingDepth = headingLevels.size;
    const headingCount = headingMatches.length;

    // ── 2. Paragraph analysis ──
    const paragraphs = text
      .split(PARAGRAPH_SPLIT_RE)
      .map(p => p.trim())
      .filter(p => p.length > 0 && !p.startsWith("#")); // exclude headings

    const paraLengths = paragraphs.map(p => p.split(/\s+/).length);
    const paraCount = paraLengths.length;

    // Coefficient of variation of paragraph lengths
    let paraCV = 0;
    if (paraCount >= 3) {
      const avgPara = paraLengths.reduce((a, b) => a + b, 0) / paraCount;
      if (avgPara > 0) {
        const variance = paraLengths.reduce((a, b) => a + Math.pow(b - avgPara, 2), 0) / paraCount;
        paraCV = Math.sqrt(variance) / avgPara;
      }
    }

    // ── 3. List detection ──
    const bulletItems = (text.match(BULLET_RE) || []).length;
    const numberedItems = (text.match(NUMBERED_LIST_RE) || []).length;
    const totalListItems = bulletItems + numberedItems;

    // ── 4. Table detection ──
    const tableRows = (text.match(TABLE_ROW_RE) || []).length;
    const tableSepRows = (text.match(TABLE_SEP_RE) || []).length;
    const dataRows = tableRows - tableSepRows;
    const tableCount = dataRows > 2 ? 1 : 0; // At least 1 header + 2 data rows = a table

    // ── 5. Formula detection ──
    const latexMatches = text.match(LATEX_RE) || [];
    const formulaCount = latexMatches.length;

    // ── 6. Compute scores ──

    // AI signal: low heading depth, no lists, no tables, no formulas, uniform paragraphs
    let aiPoints = 0;

    // Heading depth: AI tends to use only 1-2 levels
    // Human academic/technical text often has 3-5 levels
    if (headingCount > 0 && headingDepth <= 1) aiPoints += 15;
    else if (headingDepth <= 2) aiPoints += 8;

    // Heading-to-paragraph ratio: AI has few headings relative to paragraphs
    const headingRatio = paraCount > 0 ? headingCount / paraCount : 0;
    if (headingRatio === 0 && paraCount > 5) aiPoints += 10; // No structure at all
    else if (headingRatio < 0.05 && paraCount > 5) aiPoints += 5;

    // Paragraph uniformity (low CV = AI-like)
    // Human CV typically 0.5-1.5, AI typically 0.2-0.5
    if (paraCV > 0 && paraCV < 0.3) aiPoints += 20;
    else if (paraCV < 0.5) aiPoints += 10;

    // No lists (human technical writing uses lots of lists)
    if (totalListItems === 0 && paraCount > 3) aiPoints += 15;
    else if (totalListItems < 3 && paraCount > 5) aiPoints += 5;

    // No tables
    if (tableCount === 0 && paraCount > 5) aiPoints += 10;

    // No formulas (academic text often has formulas)
    if (formulaCount === 0 && paraCount > 5) aiPoints += 5;

    // Bonus: text that is ONLY paragraphs (most AI output)
    const structuralElements = headingCount + totalListItems + tableCount + formulaCount;
    if (structuralElements === 0 && paraCount > 3) aiPoints += 15;

    const score = clamp(aiPoints);

    return {
      score,
      data: {
        headingDepth,
        headingCount,
        paragraphCount: paraCount,
        paragraphCV: Math.round(paraCV * 1000) / 1000,
        listItems: totalListItems,
        tableCount,
        formulaCount,
        structuralElementCount: structuralElements,
        structuralRatio: paraCount > 0
          ? Math.round(structuralElements / (paraCount + structuralElements) * 1000) / 1000
          : 0,
      },
    };
  },
};