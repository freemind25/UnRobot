/**
 * Fingerprint Store — Linguistic Identity Classifier
 *
 * Wraps v4Fingerprint to produce normalized analysis results,
 * comparisons, and localStorage-backed history.
 */

import {
  computeAdvancedFingerprint,
  compareFingerprints,
  fingerprintStability,
  type AdvancedFingerprint,
  type FingerprintComparison,
} from '@/lib/v4Fingerprint';

// ── Public types ──────────────────────────────────────────────────────────

export interface FingerprintAnalysisResult {
  id: string;
  timestamp: string;
  label: string;
  wordCount: number;
  sentenceCount: number;
  fingerprint: AdvancedFingerprint;
  stability: number;
  /** Flattened for radar chart — 5 category averages (0-100 normalized) */
  categoryScores: Array<{
    category: string;
    label: string; // "Base", "Syntaxe", "Rythme", "Lexical", "Stylistique"
    score: number; // normalized 0-100
    features: number; // count of features in category
  }>;
  /** All 27 features flattened for bar chart */
  flatFeatures: Array<{
    name: string;
    value: number;
    category: string;
    normalizedValue: number; // 0-100
  }>;
}

export interface FingerprintComparisonResult {
  id: string;
  timestamp: string;
  label1: string;
  label2: string;
  similarity: number;
  verdict: string;
  confidence: number;
  differences: FingerprintComparison['differences'];
  categorySimilarities: Array<{ category: string; similarity: number }>;
}

export interface FingerprintDashboardData {
  currentAnalysis: FingerprintAnalysisResult | null;
  currentComparison: FingerprintComparisonResult | null;
  history: FingerprintAnalysisResult[];
}

// ── Category metadata ─────────────────────────────────────────────────────

const CATEGORY_META: Array<{
  key: keyof AdvancedFingerprint;
  category: string;
  label: string;
}> = [
  { key: 'basic', category: 'basic', label: 'Base' },
  { key: 'syntax', category: 'syntax', label: 'Syntaxe' },
  { key: 'rhythm', category: 'rhythm', label: 'Rythme' },
  { key: 'lexical', category: 'lexical', label: 'Lexical' },
  { key: 'stylistic', category: 'stylistic', label: 'Stylistique' },
];

// ── Normalization helpers ─────────────────────────────────────────────────

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/** Normalize a single basic feature to 0-100. */
function normalizeBasic(featureName: string, value: number): number {
  switch (featureName) {
    case 'avgSentenceLength':
      return clamp((value / 40) * 100, 0, 100);
    case 'vocabularyDensity':
      return clamp(value * 100, 0, 100);
    case 'connectorRate':
      return clamp(value * 100, 0, 100);
    case 'repetitionRate':
      return clamp(value * 100, 0, 100);
    case 'complexity':
      return clamp(value * 100, 0, 100);
    case 'personalMarkers':
      return clamp(value * 100, 0, 100);
    default:
      return clamp(value * 100, 0, 100);
  }
}

/** Normalize any non-basic feature (all assumed to be 0-1 ratios). */
function normalizeRatio(value: number): number {
  return clamp(value * 100, 0, 100);
}

/** Normalize a feature value based on its category. */
function normalizeFeature(category: string, featureName: string, value: number): number {
  if (category === 'basic') return normalizeBasic(featureName, value);
  return normalizeRatio(value);
}

// ── Build helpers ─────────────────────────────────────────────────────────

function buildCategoryScores(fp: AdvancedFingerprint): FingerprintAnalysisResult['categoryScores'] {
  return CATEGORY_META.map(({ key, category, label }) => {
    const obj = fp[key] as Record<string, number>;
    const entries = Object.entries(obj);
    const count = entries.length;
    const normalized = entries.map(([name, val]) => normalizeFeature(category, name, val));
    const avg = normalized.reduce((a, b) => a + b, 0) / count;
    return {
      category,
      label,
      score: Math.round(avg * 10) / 10,
      features: count,
    };
  });
}

function buildFlatFeatures(fp: AdvancedFingerprint): FingerprintAnalysisResult['flatFeatures'] {
  const result: FingerprintAnalysisResult['flatFeatures'] = [];
  for (const { key, category } of CATEGORY_META) {
    const obj = fp[key] as Record<string, number>;
    for (const [name, value] of Object.entries(obj)) {
      result.push({
        name,
        value: Math.round(value * 1000) / 1000,
        category,
        normalizedValue: Math.round(normalizeFeature(category, name, value) * 10) / 10,
      });
    }
  }
  return result;
}

// ── Core functions ────────────────────────────────────────────────────────

/**
 * Analyze a text and produce a full fingerprint analysis result.
 */
export function analyzeFingerprint(
  text: string,
  label: string,
): FingerprintAnalysisResult {
  const wordCount = text.trim().split(/\s+/).filter(Boolean).length;
  const sentenceCount = (text.match(/[.!?]+/g) || []).length || (text.trim() ? 1 : 0);
  const fingerprint = computeAdvancedFingerprint(text);
  const stability = fingerprintStability(fingerprint, wordCount);

  return {
    id: `fp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp: new Date().toISOString(),
    label: label || `Analyse #${Date.now()}`,
    wordCount,
    sentenceCount,
    fingerprint,
    stability,
    categoryScores: buildCategoryScores(fingerprint),
    flatFeatures: buildFlatFeatures(fingerprint),
  };
}

/**
 * Compare two texts and produce a fingerprint comparison result.
 */
export function compareTexts(
  text1: string,
  text2: string,
  label1: string,
  label2: string,
): FingerprintComparisonResult {
  const fp1 = computeAdvancedFingerprint(text1);
  const fp2 = computeAdvancedFingerprint(text2);
  const comparison = compareFingerprints(fp1, fp2);

  // Build category similarities
  const categorySimilarities = CATEGORY_META.map(({ key, category }) => {
    const obj1 = fp1[key] as Record<string, number>;
    const obj2 = fp2[key] as Record<string, number>;
    const keys = Object.keys(obj1);
    let totalDelta = 0;
    for (const k of keys) {
      const v1 = normalizeFeature(category, k, obj1[k]);
      const v2 = normalizeFeature(category, k, obj2[k]);
      totalDelta += Math.abs(v1 - v2);
    }
    const avgDelta = totalDelta / keys.length;
    const similarity = Math.max(0, Math.min(100, 100 - avgDelta));
    return { category, similarity: Math.round(similarity * 10) / 10 };
  });

  return {
    id: `cmp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp: new Date().toISOString(),
    label1: label1 || 'Texte 1',
    label2: label2 || 'Texte 2',
    similarity: comparison.similarity,
    verdict: comparison.verdict,
    confidence: comparison.confidence,
    differences: comparison.differences,
    categorySimilarities,
  };
}

// ── History (localStorage) ────────────────────────────────────────────────

const STORAGE_KEY = 'unrobot-fingerprint-history';
const MAX_HISTORY = 30;

/**
 * Get all saved fingerprint analyses from localStorage.
 */
export function getFingerprintHistory(): FingerprintAnalysisResult[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as FingerprintAnalysisResult[];
  } catch {
    return [];
  }
}

/**
 * Save a fingerprint analysis to history (prepends, max 30).
 */
export function saveFingerprintToHistory(result: FingerprintAnalysisResult): void {
  if (typeof window === 'undefined') return;
  const history = getFingerprintHistory();
  history.unshift(result);
  if (history.length > MAX_HISTORY) history.length = MAX_HISTORY;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
}

/**
 * Clear all fingerprint history from localStorage.
 */
export function clearFingerprintHistory(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STORAGE_KEY);
}