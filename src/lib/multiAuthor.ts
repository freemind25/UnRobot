/**
 * Multi-Author Detection Module (PLI-01)
 *
 * Detects the probability that a text was written by multiple authors
 * by analyzing stylistic consistency across segments.
 */

import { detectLanguage } from './languageDetect';

// ── Interfaces ─────────────────────────────────────────────────────

export interface StyleFingerprint {
  avgSentenceLength: number;
  vocabularyDensity: number;
  connectorRate: number;
  firstPersonRate: number;
  avgWordLength: number;
  sentenceLengthStdDev: number;
  punctuationRate: number;
  exclamationRate: number;
}

export interface StyleSegment {
  /** Character offset start. */
  start: number;
  /** Character offset end. */
  end: number;
  /** Segment text. */
  text: string;
  /** Style fingerprint for this segment. */
  fingerprint: StyleFingerprint;
  /** Cluster ID assigned to this segment. */
  cluster: number;
}

export interface StyleCluster {
  id: number;
  segmentCount: number;
  avgFingerprint: StyleFingerprint;
  charSpan: { start: number; end: number };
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
  /** Detected language of the text. */
  language: string;
  /** Estimated number of distinct authors. */
  estimatedAuthors: number;
  /** Clusters of segments with similar style. */
  clusters: StyleCluster[];
}

/* ── Constants ────────────────────────────────────────────────────── */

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

const EN_CONNECTORS = [
  "furthermore", "moreover", "consequently", "however", "therefore",
  "in addition", "thus", "hence", "nevertheless", "nonetheless",
  "in conclusion", "as a result", "for instance", "for example",
  "in other words", "on the other hand", "in contrast", "similarly",
  "additionally", "meanwhile",
];

const FIRST_PERSON_EN = [
  "i", "we", "me", "my", "mine", "our", "ours", "us",
];

const PUNCTUATION_RE = /[.,;:!?()\[\]{}"']/g;

/* ── Language detection helper ────────────────────────────────────── */

function detectTextLanguage(text: string): string {
  const words = text.toLowerCase().match(/\b[\wàâäéèêëîïôöùûüç]+\b/gi) || [];
  if (words.length < 10) return 'mixte';
  const detection = detectLanguage(text);
  if (detection.language === 'mixed') return 'mixte';
  return detection.language; // 'fr', 'en', 'ar' → kept as-is (ar treated as fr for features)
}

function getConnectors(language: string): string[] {
  if (language === 'en') return EN_CONNECTORS;
  if (language === 'mixte') return [...FR_CONNECTORS, ...EN_CONNECTORS];
  return FR_CONNECTORS;
}

function getFirstPersonWords(language: string): string[] {
  if (language === 'en') return FIRST_PERSON_EN;
  if (language === 'mixte') return [...FIRST_PERSON_FR, ...FIRST_PERSON_EN];
  return FIRST_PERSON_FR;
}

/* ── Segmentation ─────────────────────────────────────────────────── */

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

/* ── Fingerprint computation ──────────────────────────────────────── */

function computeFingerprint(text: string, language: string): StyleFingerprint {
  const connectors = getConnectors(language);
  const firstPersonWords = getFirstPersonWords(language);

  // Average sentence length & std dev
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
  const sentenceLengths = sentences.map(s => s.trim().split(/\s+/).length);
  const avgSentenceLength = sentenceLengths.length > 0
    ? sentenceLengths.reduce((sum, l) => sum + l, 0) / sentenceLengths.length
    : 0;

  // Sentence length standard deviation
  let sentenceLengthStdDev = 0;
  if (sentenceLengths.length > 1) {
    const mean = avgSentenceLength;
    const variance = sentenceLengths.reduce((sum, l) => sum + (l - mean) ** 2, 0) / sentenceLengths.length;
    sentenceLengthStdDev = Math.sqrt(variance);
  }

  // Vocabulary density (Type-Token Ratio)
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const uniqueWords = new Set(words);
  const wordCount = words.length;
  const vocabularyDensity = wordCount > 0 ? uniqueWords.size / wordCount : 0;

  // Average word length
  let totalWordLength = 0;
  for (const w of words) {
    totalWordLength += w.length;
  }
  const avgWordLength = wordCount > 0 ? totalWordLength / wordCount : 0;

  // Connector rate
  const lowerText = text.toLowerCase();
  let connectorCount = 0;
  for (const conn of connectors) {
    const regex = new RegExp(`\\b${conn.replace(/'/g, "'?")}\\b`, 'gi');
    const matches = lowerText.match(regex);
    if (matches) connectorCount += matches.length;
  }
  const connectorRate = wordCount > 0 ? connectorCount / wordCount : 0;

  // First person rate
  let firstPersonCount = 0;
  for (const fp of firstPersonWords) {
    const regex = new RegExp(`\\b${fp}\\b`, 'gi');
    const matches = lowerText.match(regex);
    if (matches) firstPersonCount += matches.length;
  }
  const firstPersonRate = wordCount > 0 ? firstPersonCount / wordCount : 0;

  // Punctuation rate (punctuation count / word count)
  const punctuationMatches = text.match(PUNCTUATION_RE);
  const punctuationCount = punctuationMatches ? punctuationMatches.length : 0;
  const punctuationRate = wordCount > 0 ? punctuationCount / wordCount : 0;

  // Exclamation rate (exclamation count / sentence count)
  const exclamMatches = text.match(/!/g);
  const exclamationCount = exclamMatches ? exclamMatches.length : 0;
  const exclamationRate = sentences.length > 0 ? exclamationCount / sentences.length : 0;

  return {
    avgSentenceLength: Math.round(avgSentenceLength * 100) / 100,
    sentenceLengthStdDev: Math.round(sentenceLengthStdDev * 100) / 100,
    vocabularyDensity: Math.round(vocabularyDensity * 1000) / 1000,
    connectorRate: Math.round(connectorRate * 1000) / 1000,
    firstPersonRate: Math.round(firstPersonRate * 1000) / 1000,
    avgWordLength: Math.round(avgWordLength * 100) / 100,
    punctuationRate: Math.round(punctuationRate * 1000) / 1000,
    exclamationRate: Math.round(exclamationRate * 1000) / 1000,
  };
}

/* ── Coefficient of Variation ─────────────────────────────────────── */

function coefficientOfVariation(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  if (mean === 0) return 0;
  const variance = values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length;
  const stdDev = Math.sqrt(variance);
  return stdDev / Math.abs(mean);
}

/* ── Fingerprint Distance ─────────────────────────────────────────── */

export function fingerprintDistance(a: StyleFingerprint, b: StyleFingerprint): number {
  const d1 = (a.avgSentenceLength - b.avgSentenceLength) / 20;
  const d2 = (a.sentenceLengthStdDev - b.sentenceLengthStdDev) / 15;
  const d3 = a.vocabularyDensity - b.vocabularyDensity;
  const d4 = (a.connectorRate - b.connectorRate) / 0.5;
  const d5 = (a.firstPersonRate - b.firstPersonRate) / 0.3;
  const d6 = a.punctuationRate - b.punctuationRate;
  const d7 = (a.avgWordLength - b.avgWordLength) / 5;
  const d8 = a.exclamationRate - b.exclamationRate;
  return Math.sqrt((d1 * d1 + d2 * d2 + d3 * d3 + d4 * d4 + d5 * d5 + d6 * d6 + d7 * d7 + d8 * d8) / 8);
}

/* ── Clustering ───────────────────────────────────────────────────── */

function computeAvgFingerprint(fingerprints: StyleFingerprint[]): StyleFingerprint {
  const n = fingerprints.length;
  if (n === 0) {
    return { avgSentenceLength: 0, sentenceLengthStdDev: 0, vocabularyDensity: 0, connectorRate: 0, firstPersonRate: 0, avgWordLength: 0, punctuationRate: 0, exclamationRate: 0 };
  }
  const sum = fingerprints.reduce((acc, fp) => ({
    avgSentenceLength: acc.avgSentenceLength + fp.avgSentenceLength,
    sentenceLengthStdDev: acc.sentenceLengthStdDev + fp.sentenceLengthStdDev,
    vocabularyDensity: acc.vocabularyDensity + fp.vocabularyDensity,
    connectorRate: acc.connectorRate + fp.connectorRate,
    firstPersonRate: acc.firstPersonRate + fp.firstPersonRate,
    punctuationRate: acc.punctuationRate + fp.punctuationRate,
    avgWordLength: acc.avgWordLength + fp.avgWordLength,
    exclamationRate: acc.exclamationRate + fp.exclamationRate,
  }), { avgSentenceLength: 0, sentenceLengthStdDev: 0, vocabularyDensity: 0, connectorRate: 0, firstPersonRate: 0, punctuationRate: 0, avgWordLength: 0, exclamationRate: 0 });

  return {
    avgSentenceLength: Math.round((sum.avgSentenceLength / n) * 100) / 100,
    sentenceLengthStdDev: Math.round((sum.sentenceLengthStdDev / n) * 100) / 100,
    vocabularyDensity: Math.round((sum.vocabularyDensity / n) * 1000) / 1000,
    connectorRate: Math.round((sum.connectorRate / n) * 1000) / 1000,
    firstPersonRate: Math.round((sum.firstPersonRate / n) * 1000) / 1000,
    punctuationRate: Math.round((sum.punctuationRate / n) * 1000) / 1000,
    avgWordLength: Math.round((sum.avgWordLength / n) * 100) / 100,
    exclamationRate: Math.round((sum.exclamationRate / n) * 1000) / 1000,
  };
}

function clusterSegments(segments: StyleSegment[]): StyleCluster[] {
  const n = segments.length;
  if (n < 2) return [];

  // Compute pairwise distances
  let totalDist = 0;
  let pairCount = 0;
  const distMatrix: number[][] = Array.from({ length: n }, () => new Array(n).fill(0));

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const d = fingerprintDistance(segments[i].fingerprint, segments[j].fingerprint);
      distMatrix[i][j] = d;
      distMatrix[j][i] = d;
      totalDist += d;
      pairCount++;
    }
  }

  const avgDist = pairCount > 0 ? totalDist / pairCount : 0;
  const distThreshold = Math.max(0.15, avgDist * 0.7);

  // Union-Find
  const parent = Array.from({ length: n }, (_, i) => i);

  function find(x: number): number {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  }

  function union(a: number, b: number) {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[ra] = rb;
  }

  // Merge segments whose distance < threshold
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (distMatrix[i][j] < distThreshold) {
        union(i, j);
      }
    }
  }

  // Build clusters
  const groups: Map<number, number[]> = new Map();
  for (let i = 0; i < n; i++) {
    const root = find(i);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root)!.push(i);
  }

  const clusterArray: StyleCluster[] = [];
  let clusterId = 0;
  for (const indices of groups.values()) {
    const clusterSegs = indices.map(i => segments[i]);
    const avgFingerprint = computeAvgFingerprint(clusterSegs.map(s => s.fingerprint));
    const charSpan = {
      start: Math.min(...clusterSegs.map(s => s.start)),
      end: Math.max(...clusterSegs.map(s => s.end)),
    };
    clusterArray.push({
      id: clusterId,
      segmentCount: clusterSegs.length,
      avgFingerprint,
      charSpan,
    });
    // Assign cluster ID to segments
    for (const i of indices) {
      segments[i].cluster = clusterId;
    }
    clusterId++;
  }

  return clusterArray;
}

/* ── Main function ────────────────────────────────────────────────── */

export function detectMultiAuthor(text: string): MultiAuthorResult {
  const language = detectTextLanguage(text);

  if (!text.trim() || text.trim().split(/\s+/).length < 30) {
    return {
      multiAuthorScore: 0,
      segmentCount: 0,
      segments: [],
      keyFeatures: ["Texte trop court pour l'analyse multi-auteur"],
      language,
      estimatedAuthors: 1,
      clusters: [],
    };
  }

  const rawSegments = splitIntoSegments(text);
  const segments: StyleSegment[] = rawSegments.map(seg => ({
    start: seg.start,
    end: seg.end,
    text: seg.text,
    fingerprint: computeFingerprint(seg.text, language),
    cluster: 0,
  }));

  if (segments.length < 2) {
    return {
      multiAuthorScore: 0,
      segmentCount: segments.length,
      segments,
      keyFeatures: ["Pas assez de segments pour comparer les styles"],
      language,
      estimatedAuthors: 1,
      clusters: [],
    };
  }

  // Clustering
  const clusters = clusterSegments(segments);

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
  const sentenceWeight = 0.35;
  const vocabWeight = 0.25;
  const connectorWeight = 0.20;
  const firstPersonWeight = 0.20;

  // Normalize CVs to 0-100 scores
  const sentenceScore = Math.min(100, (cvSentence / 0.6) * 100);
  const vocabScore = Math.min(100, (cvVocab / 0.3) * 100);
  const connectorScore = Math.min(100, (cvConnector / 0.4) * 100);
  const firstPersonScore = Math.min(100, (cvFirstPerson / 0.3) * 100);

  const cvBasedScore =
    sentenceScore * sentenceWeight +
    vocabScore * vocabWeight +
    connectorScore * connectorWeight +
    firstPersonScore * firstPersonWeight;

  // Cluster bonus
  const clusterBonus = clusters.length > 1 ? Math.min(100, (clusters.length - 1) * 40) : 0;

  const rawScore = cvBasedScore + clusterBonus;
  const multiAuthorScore = Math.round(Math.max(0, Math.min(100, rawScore)));

  // Identify key differentiating features (language-aware)
  const keyFeatures: string[] = [];

  if (language === 'en') {
    if (cvSentence > 0.4) {
      keyFeatures.push(`Strong variation in sentence length (CV: ${cvSentence.toFixed(2)})`);
    }
    if (cvVocab > 0.15) {
      keyFeatures.push(`Unequal lexical diversity across segments (CV: ${cvVocab.toFixed(2)})`);
    }
    if (cvConnector > 0.25) {
      keyFeatures.push(`Variable connector usage across segments (CV: ${cvConnector.toFixed(2)})`);
    }
    if (cvFirstPerson > 0.2) {
      keyFeatures.push(`Inconsistent first person usage (CV: ${cvFirstPerson.toFixed(2)})`);
    }
    if (clusters.length > 1) {
      keyFeatures.push(`Clustering identified ${clusters.length} distinct writing styles`);
    }
    if (keyFeatures.length === 0) {
      keyFeatures.push("No significant stylistic variation detected");
    }
  } else {
    // FR or mixte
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
    if (clusters.length > 1) {
      keyFeatures.push(`Clustering a identifié ${clusters.length} groupes de style distincts`);
    }
    if (keyFeatures.length === 0) {
      keyFeatures.push("Aucune variation stylistique significative détectée");
    }
  }

  return {
    multiAuthorScore,
    segmentCount: segments.length,
    segments,
    keyFeatures,
    language,
    estimatedAuthors: clusters.length,
    clusters,
  };
}