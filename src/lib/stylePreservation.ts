/**
 * Style Preservation Metrics — Phase 1.3
 *
 * Computes 4 style preservation metrics by comparing before/after texts:
 * - vocabularyPreservation: TTR divergence
 * - tonePreservation: formality marker ratio divergence
 * - intentPreservation: key content word overlap
 * - meaningPreservation: bigram overlap
 */

import { splitSentences } from './utils';

export interface StylePreservationInput {
  originalText: string;
  humanizedText: string;
  originalScore: number;
  humanizedScore: number;
}

export interface StylePreservationResult {
  vocabularyPreservation: number;     // 0-100, how well vocabulary diversity was maintained
  tonePreservation: number;          // 0-100, how well the tone/register was maintained
  intentPreservation: number;        // 0-100, how well the original intent was preserved
  meaningPreservation: number;       // 0-100, how well the meaning was preserved
  overall: number;                   // weighted average
}

export function computeStylePreservation(input: StylePreservationInput): StylePreservationResult {
  // vocabulary: compare TTR before/after (1.0 = identical, lower = diverged)
  const vocabBefore = computeTTR(input.originalText);
  const vocabAfter = computeTTR(input.humanizedText);
  const vocabularyPreservation = Math.round(Math.max(0, 100 - Math.abs(vocabBefore - vocabAfter) * 500));

  // tone: compare formality markers ratio before/after
  const toneBefore = computeFormalityScore(input.originalText);
  const toneAfter = computeFormalityScore(input.humanizedText);
  const tonePreservation = Math.round(Math.max(0, 100 - Math.abs(toneBefore - toneAfter) * 200));

  // intent: compare key content words overlap (nouns, adjectives, verbs)
  const intentPreservation = computeContentOverlap(input.originalText, input.humanizedText);

  // meaning: bigram overlap between original and humanized
  const meaningPreservation = computeBigramOverlap(input.originalText, input.humanizedText);

  const overall = Math.round(vocabularyPreservation * 0.2 + tonePreservation * 0.2 + intentPreservation * 0.3 + meaningPreservation * 0.3);

  return { vocabularyPreservation, tonePreservation, intentPreservation, meaningPreservation, overall };
}

/** Type-Token Ratio: unique words / total words */
export function computeTTR(text: string): number {
  const words = text.toLowerCase().match(/\b[\wàâäéèêëîïôöùûüç]+\b/gi) || [];
  if (words.length === 0) return 0;
  return new Set(words).size / words.length;
}

/** Formality score: ratio of formal vs informal markers (0 = informal, 1 = formal) */
export function computeFormalityScore(text: string): number {
  const formal = (text.match(/\b(en effet|cependant|par conséquent|il convient|notamment|cependant|en revanche)\b/gi) || []).length;
  const informal = (text.match(/\b(du coup|en gros|franchement|genre|truc|bon|alors là)\b/gi) || []).length;
  const total = formal + informal;
  if (total === 0) return 0.5;
  return formal / total;
}

/** Content word overlap: capitalised words (nouns/proper nouns) and numbers */
export function computeContentOverlap(original: string, humanized: string): number {
  const contentRe = /\b[A-ZÀÂÉÈÊÏÔÙÛÜ][\wàâäéèêëîïôöùûüç]{2,}\b|\b\d+[\.,]?\d*\b/g;
  const origContent = new Set((original.match(contentRe) || []).map(w => w.toLowerCase()));
  const humanContent = new Set((humanized.match(contentRe) || []).map(w => w.toLowerCase()));
  if (origContent.size === 0) return 100;
  let overlap = 0;
  for (const w of origContent) if (humanContent.has(w)) overlap++;
  return Math.round((overlap / origContent.size) * 100);
}

/** Bigram overlap: proportion of original bigrams present in humanized text */
export function computeBigramOverlap(original: string, humanized: string): number {
  const origWords = (original.toLowerCase().match(/\b[\wàâäéèêëîïôöùûüç]+\b/gi) || []);
  const humanWords = (humanized.toLowerCase().match(/\b[\wàâäéèêëîïôöùûüç]+\b/gi) || []);

  const origBigrams = new Set<string>();
  for (let i = 0; i < origWords.length - 1; i++) origBigrams.add(origWords[i] + ' ' + origWords[i + 1]);

  const humanBigrams = new Set<string>();
  for (let i = 0; i < humanWords.length - 1; i++) humanBigrams.add(humanWords[i] + ' ' + humanWords[i + 1]);

  if (origBigrams.size === 0) return 100;
  let overlap = 0;
  for (const bg of origBigrams) if (humanBigrams.has(bg)) overlap++;
  return Math.round((overlap / origBigrams.size) * 100);
}