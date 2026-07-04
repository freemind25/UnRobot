/**
 * Multi-Author Detection Module (PLI-01)
 *
 * Detects the probability that a text was written by multiple authors
 * by analyzing stylistic consistency across segments.
 */

export interface StyleSegment {
  /** Character offset start. */
  start: number;
  /** Character offset end. */
  end: number;
  /** Segment text. */
  text: string;
  /** Style fingerprint for this segment. */
  fingerprint: {
    avgSentenceLength: number;
    vocabularyDensity: number;
    connectorRate: number;
    firstPersonRate: number;
  };
}

export interface MultiAuthorResult {
  /** Overall probability of multiple authors (0-100). */
  multiAuthorScore: number;
  /** Number of detected style segments. */
  segmentCount: number;
  /** Segments with their author fingerprint. */
  segments: StyleSegment[];
  /** Key differentiating features. */
  keyFeatures: string[];
}

/* ── Helpers ────────────────────────────────────────────────────── */

const FR_CONNECTORS = [
  "en effet", "cependant", "de plus", "par ailleurs", "en outre",
  "par conséquent", "néanmoins", "toutefois", "enfin", "ensuite",
  "d'une part", "d'autre part", "donc", "car", "mais", "ou", "et",
  "puisque", "ainsi", "c'est-à-dire",
];

const FIRST_PERSON_FR = [
  "je", "j'", "nous", "me", "m'", "mon", "ma", "mes",
  "notre", "nos", "moi", "nous",
];

function splitIntoSegments(text: string): { text: string; start: number; end: number }[] {
  const paragraphs = text.split(/\n\s*\n/).filter(p => p.trim().length > 0);
  const segments: { text: string; start: number; end: number }[] = [];

  let offset = 0;
  for (const para of paragraphs) {
    const trimmed = para.trim();
    const start = text.indexOf(trimmed, offset);
    if (start === -1) continue;
    const end = start + trimmed.length;
    segments.push({ text: trimmed, start, end });
    offset = end;
  }

  // If not enough paragraphs, split by sentences into groups of 3-5
  if (segments.length < 3) {
    const sentenceEnd = /[.!?]+/;
    const allSentences = text.split(sentenceEnd).map(s => s.trim()).filter(Boolean);
    const groupSize = Math.max(2, Math.ceil(allSentences.length / Math.max(4, Math.floor(allSentences.length / 2))));

    const grouped: { text: string; start: number; end: number }[] = [];
    let currentGroup: string[] = [];
    let groupStart = 0;

    for (const sentence of allSentences) {
      const idx = text.indexOf(sentence, groupStart);
      if (idx === -1) continue;

      if (currentGroup.length === 0) groupStart = idx;
      currentGroup.push(sentence);

      if (currentGroup.length >= groupSize) {
        const fullText = currentGroup.join('. ');
        grouped.push({
          text: fullText,
          start: groupStart,
          end: groupStart + fullText.length,
        });
        currentGroup = [];
      }
    }

    if (currentGroup.length > 0) {
      const fullText = currentGroup.join('. ');
      grouped.push({
        text: fullText,
        start: groupStart,
        end: groupStart + fullText.length,
      });
    }

    return grouped.length >= 2 ? grouped : segments;
  }

  return segments;
}

function computeFingerprint(text: string): StyleSegment['fingerprint'] {
  // Average sentence length
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
  const avgSentenceLength = sentences.length > 0
    ? sentences.reduce((sum, s) => sum + s.trim().split(/\s+/).length, 0) / sentences.length
    : 0;

  // Vocabulary density (Type-Token Ratio)
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const uniqueWords = new Set(words);
  const vocabularyDensity = words.length > 0 ? uniqueWords.size / words.length : 0;

  // Connector rate
  const lowerText = text.toLowerCase();
  let connectorCount = 0;
  for (const conn of FR_CONNECTORS) {
    const regex = new RegExp(`\\b${conn.replace(/'/g, "'?")}\\b`, 'gi');
    const matches = lowerText.match(regex);
    if (matches) connectorCount += matches.length;
  }
  const connectorRate = words.length > 0 ? connectorCount / words.length : 0;

  // First person rate
  let firstPersonCount = 0;
  for (const fp of FIRST_PERSON_FR) {
    const regex = new RegExp(`\\b${fp}\\b`, 'gi');
    const matches = lowerText.match(regex);
    if (matches) firstPersonCount += matches.length;
  }
  const firstPersonRate = words.length > 0 ? firstPersonCount / words.length : 0;

  return {
    avgSentenceLength: Math.round(avgSentenceLength * 100) / 100,
    vocabularyDensity: Math.round(vocabularyDensity * 1000) / 1000,
    connectorRate: Math.round(connectorRate * 1000) / 1000,
    firstPersonRate: Math.round(firstPersonRate * 1000) / 1000,
  };
}

function coefficientOfVariation(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  if (mean === 0) return 0;
  const variance = values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length;
  const stdDev = Math.sqrt(variance);
  return stdDev / mean;
}

/* ── Main function ──────────────────────────────────────────────── */

export function detectMultiAuthor(text: string): MultiAuthorResult {
  if (!text.trim() || text.trim().split(/\s+/).length < 30) {
    return {
      multiAuthorScore: 0,
      segmentCount: 0,
      segments: [],
      keyFeatures: ["Texte trop court pour l'analyse multi-auteur"],
    };
  }

  const rawSegments = splitIntoSegments(text);
  const segments: StyleSegment[] = rawSegments.map(seg => ({
    start: seg.start,
    end: seg.end,
    text: seg.text,
    fingerprint: computeFingerprint(seg.text),
  }));

  if (segments.length < 2) {
    return {
      multiAuthorScore: 0,
      segmentCount: segments.length,
      segments,
      keyFeatures: ["Pas assez de segments pour comparer les styles"],
    };
  }

  // Calculate variance for each metric
  const sentenceLengths = segments.map(s => s.fingerprint.avgSentenceLength);
  const vocabDensities = segments.map(s => s.fingerprint.vocabularyDensity);
  const connectorRates = segments.map(s => s.fingerprint.connectorRate);
  const firstPersonRates = segments.map(s => s.fingerprint.firstPersonRate);

  const cvSentence = coefficientOfVariation(sentenceLengths);
  const cvVocab = coefficientOfVariation(vocabDensities);
  const cvConnector = coefficientOfVariation(connectorRates);
  const cvFirstPerson = coefficientOfVariation(firstPersonRates);

  // Thresholds based on observed human vs multi-author CVs
  // Human single author: sentence CV 0.2-0.4, vocab CV 0.05-0.15
  // Multi-author: sentence CV 0.4+, vocab CV 0.15+
  const sentenceWeight = 0.35;
  const vocabWeight = 0.25;
  const connectorWeight = 0.20;
  const firstPersonWeight = 0.20;

  // Normalize CVs to 0-100 scores
  const sentenceScore = Math.min(100, (cvSentence / 0.6) * 100);
  const vocabScore = Math.min(100, (cvVocab / 0.3) * 100);
  const connectorScore = Math.min(100, (cvConnector / 0.4) * 100);
  const firstPersonScore = Math.min(100, (cvFirstPerson / 0.3) * 100);

  const rawScore =
    sentenceScore * sentenceWeight +
    vocabScore * vocabWeight +
    connectorScore * connectorWeight +
    firstPersonScore * firstPersonWeight;

  const multiAuthorScore = Math.round(Math.max(0, Math.min(100, rawScore)));

  // Identify key differentiating features
  const keyFeatures: string[] = [];

  if (cvSentence > 0.4) {
    keyFeatures.push(`Variation forte de la longueur des phrases (CV: ${cvSentence.toFixed(2)})`);
  }
  if (cvVocab > 0.15) {
    keyFeatures.push(`Diversité lexicale inégale entre les segments (CV: ${cvVocab.toFixed(2)})`);
  }
  if (cvConnector > 0.25) {
    keyFeatures.push(`Taux de connecteurs variable entre les segments (CV: ${cvConnector.toFixed(2)})`);
  }
  if (cvFirstPerson > 0.2) {
    keyFeatures.push(`Utilisation de la première personne incohérente (CV: ${cvFirstPerson.toFixed(2)})`);
  }

  if (keyFeatures.length === 0) {
    keyFeatures.push("Aucune variation stylistique significative détectée");
  }

  return {
    multiAuthorScore,
    segmentCount: segments.length,
    segments,
    keyFeatures,
  };
}