/**
 * Tests for fingerprintStore
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  analyzeFingerprint,
  compareTexts,
  getFingerprintHistory,
  saveFingerprintToHistory,
  clearFingerprintHistory,
  type FingerprintAnalysisResult,
} from '@/lib/observatory/fingerprintStore';

// ── Sample texts ───────────────────────────────────────────────────────────

const LONG_TEXT_FR = `La linguistique forensique est une discipline fascinante qui permet d'identifier les auteurs de textes anonymes en analysant leur style d'écriture. Les chercheurs étudient divers marqueurs linguistiques tels que la longueur moyenne des phrases, la richesse du vocabulaire, et les habitudes syntaxiques. Chaque auteur développe inconsciemment une signature linguistique unique qui est très difficile à imiter. Les analyses statistiques modernes peuvent comparer ces empreintes numériques avec une grande précision. Cette approche a été utilisée dans de nombreuses affaires judiciaires pour confirmer ou infirmer l'authenticité de documents contestés. Les avancées récentes en traitement du langage naturel ont considérablement amélioré la fiabilité de ces méthodes d'identification. Toutefois, il reste important de noter que la stabilité de l'empreinte dépend largement de la longueur du texte analysé. Un texte trop court ne fournit pas suffisamment de données pour établir un profil fiable de l'auteur. Les analyses les plus précises nécessitent généralement au moins deux cents mots pour produire des résultats significatifs et reproductibles dans le temps.`;

const LONG_TEXT_EN = `Forensic linguistics is a fascinating discipline that allows the identification of anonymous text authors by analyzing their writing style. Researchers study various linguistic markers such as average sentence length, vocabulary richness, and syntactic habits. Each author unconsciously develops a unique linguistic signature that is very difficult to imitate. Modern statistical analyses can compare these digital fingerprints with great precision. This approach has been used in numerous legal cases to confirm or refute the authenticity of disputed documents. Recent advances in natural language processing have significantly improved the reliability of these identification methods. However, it remains important to note that the stability of the fingerprint depends largely on the length of the analyzed text. A text that is too short does not provide enough data to establish a reliable author profile. The most accurate analyses generally require at least two hundred words to produce significant and reproducible results over time.`;

const SHORT_TEXT = `Hello world.`;

// ── Mock localStorage ──────────────────────────────────────────────────────

const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => { store[key] = value; },
    removeItem: (key: string) => { delete store[key]; },
    clear: () => { store = {}; },
  };
})();

beforeEach(() => {
  localStorageMock.clear();
  vi.stubGlobal('localStorage', localStorageMock);
});

// ── Tests ──────────────────────────────────────────────────────────────────

describe('fingerprintStore', () => {
  describe('analyzeFingerprint', () => {
    it('returns all expected fields', () => {
      const result = analyzeFingerprint(LONG_TEXT_FR, 'Test');
      expect(result.id).toBeDefined();
      expect(result.timestamp).toBeDefined();
      expect(result.label).toBe('Test');
      expect(result.wordCount).toBeGreaterThan(0);
      expect(result.sentenceCount).toBeGreaterThan(0);
      expect(result.fingerprint).toBeDefined();
      expect(result.stability).toBeDefined();
      expect(result.categoryScores).toBeDefined();
      expect(result.flatFeatures).toBeDefined();
      // Check nested fingerprint categories
      expect(result.fingerprint.basic).toBeDefined();
      expect(result.fingerprint.syntax).toBeDefined();
      expect(result.fingerprint.rhythm).toBeDefined();
      expect(result.fingerprint.lexical).toBeDefined();
      expect(result.fingerprint.stylistic).toBeDefined();
    });

    it('categoryScores has exactly 5 entries', () => {
      const result = analyzeFingerprint(LONG_TEXT_FR, 'Test');
      expect(result.categoryScores).toHaveLength(5);
      const categories = result.categoryScores.map(cs => cs.category);
      expect(categories).toContain('basic');
      expect(categories).toContain('syntax');
      expect(categories).toContain('rhythm');
      expect(categories).toContain('lexical');
      expect(categories).toContain('stylistic');
    });

    it('flatFeatures has 27 entries (6+6+5+5+5)', () => {
      const result = analyzeFingerprint(LONG_TEXT_FR, 'Test');
      expect(result.flatFeatures).toHaveLength(27);
    });

    it('category scores are in 0-100 range', () => {
      const result = analyzeFingerprint(LONG_TEXT_FR, 'Test');
      for (const cs of result.categoryScores) {
        expect(cs.score).toBeGreaterThanOrEqual(0);
        expect(cs.score).toBeLessThanOrEqual(100);
      }
    });

    it('flatFeatures normalized values are in 0-100 range', () => {
      const result = analyzeFingerprint(LONG_TEXT_FR, 'Test');
      for (const f of result.flatFeatures) {
        expect(f.normalizedValue).toBeGreaterThanOrEqual(0);
        expect(f.normalizedValue).toBeLessThanOrEqual(100);
      }
    });

    it('stability is 0 for very short text (< 10 words)', () => {
      const result = analyzeFingerprint(SHORT_TEXT, 'Short');
      expect(result.wordCount).toBeLessThan(10);
      expect(result.stability).toBe(0);
    });

    it('word count and sentence count are computed correctly', () => {
      const text = 'Première phrase. Deuxième phrase! Troisième question? Quatrième.';
      const result = analyzeFingerprint(text, 'Count test');
      // Split by whitespace: 7 words
      expect(result.wordCount).toBe(7);
      // Split by . ! ?: 4 sentence-ending marks
      expect(result.sentenceCount).toBe(4);
    });

    it('generates unique IDs', () => {
      const r1 = analyzeFingerprint(LONG_TEXT_FR, 'A');
      const r2 = analyzeFingerprint(LONG_TEXT_FR, 'B');
      expect(r1.id).not.toBe(r2.id);
    });

    it('category scores have correct labels', () => {
      const result = analyzeFingerprint(LONG_TEXT_FR, 'Test');
      const labels = result.categoryScores.map(cs => cs.label);
      expect(labels).toContain('Base');
      expect(labels).toContain('Syntaxe');
      expect(labels).toContain('Rythme');
      expect(labels).toContain('Lexical');
      expect(labels).toContain('Stylistique');
    });
  });

  describe('compareTexts', () => {
    it('returns comparison result with verdict', () => {
      const result = compareTexts(LONG_TEXT_FR, LONG_TEXT_EN, 'FR', 'EN');
      expect(result.id).toBeDefined();
      expect(result.timestamp).toBeDefined();
      expect(result.label1).toBe('FR');
      expect(result.label2).toBe('EN');
      expect(result.similarity).toBeGreaterThanOrEqual(0);
      expect(result.similarity).toBeLessThanOrEqual(100);
      expect(result.verdict).toBeDefined();
      expect(typeof result.verdict).toBe('string');
      expect(result.confidence).toBeGreaterThanOrEqual(0);
      expect(result.confidence).toBeLessThanOrEqual(100);
      expect(result.differences).toBeDefined();
      expect(Array.isArray(result.differences)).toBe(true);
    });

    it('comparison has categorySimilarities with 5 entries', () => {
      const result = compareTexts(LONG_TEXT_FR, LONG_TEXT_EN, 'FR', 'EN');
      expect(result.categorySimilarities).toHaveLength(5);
      for (const cs of result.categorySimilarities) {
        expect(cs.category).toBeDefined();
        expect(cs.similarity).toBeGreaterThanOrEqual(0);
        expect(cs.similarity).toBeLessThanOrEqual(100);
      }
    });

    it('same text produces very high similarity', () => {
      const result = compareTexts(LONG_TEXT_FR, LONG_TEXT_FR, 'A', 'B');
      expect(result.similarity).toBeGreaterThan(85);
      expect(result.verdict).toBe('same_author');
    });
  });

  describe('localStorage history', () => {
    it('getFingerprintHistory returns empty array initially', () => {
      const history = getFingerprintHistory();
      expect(history).toEqual([]);
    });

    it('saveFingerprintToHistory adds to history', () => {
      const result = analyzeFingerprint(LONG_TEXT_FR, 'History test');
      saveFingerprintToHistory(result);
      const history = getFingerprintHistory();
      expect(history).toHaveLength(1);
      expect(history[0].id).toBe(result.id);
    });

    it('clearFingerprintHistory empties history', () => {
      const result = analyzeFingerprint(LONG_TEXT_FR, 'To clear');
      saveFingerprintToHistory(result);
      expect(getFingerprintHistory()).toHaveLength(1);
      clearFingerprintHistory();
      expect(getFingerprintHistory()).toHaveLength(0);
    });

    it('history is capped at 30 entries', () => {
      // Save 32 entries
      for (let i = 0; i < 32; i++) {
        const result = analyzeFingerprint(LONG_TEXT_FR, `Entry ${i}`);
        saveFingerprintToHistory(result);
      }
      const history = getFingerprintHistory();
      expect(history).toHaveLength(30);
      // Most recent first
      expect(history[0].label).toBe('Entry 31');
    });

    it('new entries are prepended (most recent first)', () => {
      const r1 = analyzeFingerprint(LONG_TEXT_FR, 'First');
      const r2 = analyzeFingerprint(LONG_TEXT_EN, 'Second');
      saveFingerprintToHistory(r1);
      saveFingerprintToHistory(r2);
      const history = getFingerprintHistory();
      expect(history).toHaveLength(2);
      expect(history[0].id).toBe(r2.id);
      expect(history[1].id).toBe(r1.id);
    });
  });
});