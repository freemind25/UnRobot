/**
 * Consistency Lab Engine — analyse la cohérence stylistique d'un long texte
 * en le découpant en sections et en mesurant l'écart de chaque section
 * par rapport à l'empreinte stylistique globale.
 */

import { analyzeText, type AIAnalysisResult } from "@/lib/textAnalysis";
import { computeStyleDistance, type StyleVector, type StyleDistanceResult } from "@/lib/styleDistance";

// ── Types publics ─────────────────────────────────────────────────────

export interface SectionAnalysis {
  index: number;
  label: string;               // "§1", "§2", etc.
  startChar: number;
  endChar: number;
  wordCount: number;
  sentenceCount: number;
  fingerprint: StyleVector;
  distanceFromMean: StyleDistanceResult;  // distance from the overall text fingerprint
  status: "consistent" | "warning" | "flagged";
}

export interface ConsistencyReport {
  overallFingerprint: StyleVector;
  sections: SectionAnalysis[];
  summary: {
    totalSections: number;
    consistent: number;
    warnings: number;
    flagged: number;
    authorConsistencyIndex: number;  // 0-100, inverse of average distance
    mostDeviating: SectionAnalysis | null;
  };
}

// ── Helpers locaux ───────────────────────────────────────────────────

/** Compte les mots d'un texte (mots alphabétiques). */
function countWords(text: string): number {
  return text
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 0 && /[a-zàâäéèêëïîôùûüÿçœæ]/i.test(w))
    .length;
}

/** Compte approximativement les phrases. */
function countSentences(text: string): number {
  const matches = text.match(/[.!?…]+/g);
  return matches ? matches.length : 0;
}

// ── Découpage ────────────────────────────────────────────────────────

/**
 * Découpe un texte en sections par paragraphes.
 * Fusionne les paragraphes trop courts (<30 mots) avec le précédent.
 */
function splitByParagraphs(text: string): Array<{ text: string; start: number; end: number }> {
  // Découper par double-retour puis simple-retour
  const rawParts = text.split(/\n\n|\n/).map((p) => p.trim()).filter((p) => p.length > 0);

  if (rawParts.length === 0) return [];

  const MIN_WORDS = 30;
  const sections: Array<{ text: string; start: number; end: number }> = [];

  // Reconstruire les offsets dans le texte original
  let runningOffset = 0;
  const partsWithOffsets: Array<{ text: string; start: number; end: number }> = [];

  for (const part of rawParts) {
    const idx = text.indexOf(part, runningOffset);
    if (idx === -1) continue;
    partsWithOffsets.push({ text: part, start: idx, end: idx + part.length });
    runningOffset = idx + part.length;
  }

  // Fusionner les sections trop courtes avec la précédente
  let current = { ...partsWithOffsets[0] };

  for (let i = 1; i < partsWithOffsets.length; i++) {
    const part = partsWithOffsets[i];
    if (countWords(part.text) < MIN_WORDS && sections.length >= 0) {
      // Fusionner dans la section courante
      current.text = current.text + "\n\n" + part.text;
      current.end = part.end;
    } else {
      sections.push(current);
      current = { ...part };
    }
  }
  sections.push(current);

  return sections;
}

/**
 * Découpe un texte en tronçons d'environ 300 mots.
 */
function splitByChunks(text: string, targetWords: number = 300): Array<{ text: string; start: number; end: number }> {
  const words = text.split(/(\s+)/);
  const sections: Array<{ text: string; start: number; end: number }> = [];
  let pos = 0;

  while (pos < words.length) {
    const chunk = words.slice(pos, pos + targetWords * 2).join("").trim(); // *2 car moitié sont des espaces
    const wordArray = chunk.split(/\s+/).filter((w) => w.length > 0 && /[a-zàâäéèêëïîôùûüÿçœæ]/i.test(w));

    if (wordArray.length === 0) break;

    // Trouver la fin approximative dans le texte original
    const chunkText = wordArray.slice(0, targetWords).join(" ");
    const endOffset = text.indexOf(chunkText, text.indexOf(chunkText));
    const startOffset = text.indexOf(chunkText);

    const actualStart = startOffset >= 0 ? startOffset : sections.length > 0 ? sections[sections.length - 1].end + 1 : 0;
    const actualEnd = endOffset >= 0 ? endOffset + chunkText.length : text.length;

    sections.push({
      text: chunkText,
      start: actualStart,
      end: actualEnd,
    });

    pos += targetWords * 2;
  }

  return sections;
}

// ── Fonction principale ──────────────────────────────────────────────

/**
 * Analyse la cohérence stylistique d'un long texte.
 *
 * @param text      Le texte complet à analyser
 * @param splitMode "paragraph" (défaut) ou "chunks" (~300 mots)
 */
export function analyzeConsistency(
  text: string,
  splitMode: "paragraph" | "chunks" = "paragraph",
): ConsistencyReport {
  // 1. Empreinte globale
  const overallResult = analyzeText(text);
  const overallFingerprint: StyleVector = {
    sentenceLength: overallResult.styleFingerprint.sentenceLength,
    vocabularyDensity: overallResult.styleFingerprint.vocabularyDensity,
    connectorRate: overallResult.styleFingerprint.connectorRate,
    repetitionRate: overallResult.styleFingerprint.repetitionRate,
    complexity: overallResult.styleFingerprint.complexity,
    personalMarkers: overallResult.styleFingerprint.personalMarkers,
  };

  // 2. Découper en sections
  const rawSections = splitMode === "paragraph"
    ? splitByParagraphs(text)
    : splitByChunks(text);

  if (rawSections.length === 0) {
    return {
      overallFingerprint,
      sections: [],
      summary: {
        totalSections: 0,
        consistent: 0,
        warnings: 0,
        flagged: 0,
        authorConsistencyIndex: 100,
        mostDeviating: null,
      },
    };
  }

  // 3. Analyser chaque section
  const sections: SectionAnalysis[] = rawSections.map((section, i) => {
    const sectionResult = analyzeText(section.text);
    const sectionFingerprint: StyleVector = {
      sentenceLength: sectionResult.styleFingerprint.sentenceLength,
      vocabularyDensity: sectionResult.styleFingerprint.vocabularyDensity,
      connectorRate: sectionResult.styleFingerprint.connectorRate,
      repetitionRate: sectionResult.styleFingerprint.repetitionRate,
      complexity: sectionResult.styleFingerprint.complexity,
      personalMarkers: sectionResult.styleFingerprint.personalMarkers,
    };

    const distance = computeStyleDistance(sectionFingerprint, overallFingerprint);

    // Classification
    let status: "consistent" | "warning" | "flagged";
    if (distance.styleDistance < 20) {
      status = "consistent";
    } else if (distance.styleDistance < 40) {
      status = "warning";
    } else {
      status = "flagged";
    }

    return {
      index: i,
      label: `§${i + 1}`,
      startChar: section.start,
      endChar: section.end,
      wordCount: countWords(section.text),
      sentenceCount: countSentences(section.text),
      fingerprint: sectionFingerprint,
      distanceFromMean: distance,
      status,
    };
  });

  // 4. Calculer l'ACI
  const avgDistance = sections.reduce((sum, s) => sum + s.distanceFromMean.styleDistance, 0) / sections.length;
  const authorConsistencyIndex = Math.max(0, Math.min(100, Math.round(100 - avgDistance)));

  // 5. Comptages
  const consistent = sections.filter((s) => s.status === "consistent").length;
  const warnings = sections.filter((s) => s.status === "warning").length;
  const flagged = sections.filter((s) => s.status === "flagged").length;

  // 6. Section la plus déviante
  const mostDeviating = sections.reduce<SectionAnalysis | null>(
    (best, s) => {
      if (!best || s.distanceFromMean.styleDistance > best.distanceFromMean.styleDistance) {
        return s;
      }
      return best;
    },
    null,
  );

  return {
    overallFingerprint,
    sections,
    summary: {
      totalSections: sections.length,
      consistent,
      warnings,
      flagged,
      authorConsistencyIndex,
      mostDeviating,
    },
  };
}