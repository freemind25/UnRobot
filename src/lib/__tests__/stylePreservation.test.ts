import { describe, it, expect } from 'vitest';
import {
  computeStylePreservation,
  computeTTR,
  computeFormalityScore,
  computeContentOverlap,
  computeBigramOverlap,
} from '../stylePreservation';

// ── TTR helper ──────────────────────────────────────────────────────────

describe('computeTTR', () => {
  it('returns 0 for empty string', () => {
    expect(computeTTR('')).toBe(0);
  });

  it('returns 1.0 when all words are unique', () => {
    // 5 unique words out of 5 total → TTR = 1.0
    expect(computeTTR('Le chat mange la souris')).toBe(1);
  });

  it('returns lower TTR when words repeat', () => {
    // "le le le le" → 1 unique / 4 total = 0.25
    expect(computeTTR('le le le le')).toBe(0.25);
  });

  it('handles French accented characters', () => {
    const ttr = computeTTR('C\'est une phrase avec des accents éèêë àâä');
    expect(ttr).toBeGreaterThan(0);
    expect(ttr).toBeLessThanOrEqual(1);
  });
});

// ── Formality helper ────────────────────────────────────────────────────

describe('computeFormalityScore', () => {
  it('returns 0.5 for neutral text (no markers)', () => {
    expect(computeFormalityScore('Le chat mange la souris')).toBe(0.5);
  });

  it('returns 1.0 for purely formal text', () => {
    expect(computeFormalityScore('En effet, il convient notamment de considérer cependant.')).toBe(1);
  });

  it('returns 0 for purely informal text', () => {
    expect(computeFormalityScore('Du coup en gros franchement genre truc bon alors là.')).toBe(0);
  });

  it('returns intermediate value for mixed text', () => {
    const score = computeFormalityScore('En effet, du coup il convient de considérer genre.');
    expect(score).toBeGreaterThan(0);
    expect(score).toBeLessThan(1);
  });
});

// ── Content overlap ─────────────────────────────────────────────────────

describe('computeContentOverlap', () => {
  it('returns 100 for identical texts', () => {
    const text = 'Paris est la capitale de la France.';
    expect(computeContentOverlap(text, text)).toBe(100);
  });

  it('returns 100 when no content words (lowercase only)', () => {
    expect(computeContentOverlap('le chat est là', 'le chien est parti')).toBe(100);
  });

  it('returns 0 for completely different content words', () => {
    expect(computeContentOverlap('Paris est grand', 'Tokyo est petit')).toBe(0);
  });

  it('returns partial overlap for similar texts', () => {
    const original = 'Paris est la capitale de la France';
    const humanized = 'Paris demeure la ville principale de la France';
    const overlap = computeContentOverlap(original, humanized);
    expect(overlap).toBeGreaterThan(0);
    expect(overlap).toBeLessThanOrEqual(100);
  });
});

// ── Bigram overlap ──────────────────────────────────────────────────────

describe('computeBigramOverlap', () => {
  it('returns 100 for identical texts', () => {
    const text = 'Le chat mange la souris tranquillement.';
    expect(computeBigramOverlap(text, text)).toBe(100);
  });

  it('returns 100 for empty text', () => {
    expect(computeBigramOverlap('', '')).toBe(100);
  });

  it('returns 0 for completely different text', () => {
    expect(computeBigramOverlap('Le chat mange la souris', 'Un chien dort sur le canapé')).toBe(0);
  });

  it('returns partial overlap for slightly modified text', () => {
    const original = 'Le chat mange tranquillement la souris';
    const humanized = 'Le chat mange calmement la souris';
    const overlap = computeBigramOverlap(original, humanized);
    expect(overlap).toBeGreaterThan(0);
    expect(overlap).toBeLessThan(100);
  });
});

// ── computeStylePreservation (integration) ──────────────────────────────

describe('computeStylePreservation', () => {
  const baseInput = {
    originalScore: 75,
    humanizedScore: 30,
  };

  it('returns 100 for all metrics with identical texts', () => {
    const text = 'Intelligence artificielle et apprentissage automatique transforment le monde moderne.';
    const result = computeStylePreservation({
      ...baseInput,
      originalText: text,
      humanizedText: text,
    });

    expect(result.vocabularyPreservation).toBe(100);
    expect(result.tonePreservation).toBe(100);
    expect(result.intentPreservation).toBe(100);
    expect(result.meaningPreservation).toBe(100);
    expect(result.overall).toBe(100);
  });

  it('returns high preservation for slightly modified text', () => {
    const original = 'L\'intelligence artificielle transforme le monde moderne de manière significative.';
    const humanized = 'L\'intelligence artificielle change le monde actuel de façon notable.';

    const result = computeStylePreservation({
      ...baseInput,
      originalText: original,
      humanizedText: humanized,
    });

    // Vocabulary should be high (similar word counts, similar diversity)
    expect(result.vocabularyPreservation).toBeGreaterThanOrEqual(80);
    // Tone should be high (no formal/informal markers in either)
    expect(result.tonePreservation).toBe(100);
    // Intent should be high (same key content words: Intelligence, artificielle, monde)
    expect(result.intentPreservation).toBeGreaterThanOrEqual(50);
    // Meaning should have some overlap via bigrams
    expect(result.meaningPreservation).toBeGreaterThanOrEqual(20);
    // Overall should be reasonably high
    expect(result.overall).toBeGreaterThanOrEqual(30);
  });

  it('returns low preservation for completely different text', () => {
    const original = 'L\'Intelligence Artificielle révolutionne Paris et la France en 2024.';
    const humanized = 'La cuisine italienne est délicieuse avec du fromage et des pâtes.';

    const result = computeStylePreservation({
      ...baseInput,
      originalText: original,
      humanizedText: humanized,
    });

    expect(result.meaningPreservation).toBe(0);
    expect(result.intentPreservation).toBe(0);
    expect(result.overall).toBeLessThan(50);
  });

  it('all metrics are between 0 and 100', () => {
    const result = computeStylePreservation({
      ...baseInput,
      originalText: 'Un texte de test avec quelques mots.',
      humanizedText: 'Un autre texte complètement différent ici maintenant.',
    });

    expect(result.vocabularyPreservation).toBeGreaterThanOrEqual(0);
    expect(result.vocabularyPreservation).toBeLessThanOrEqual(100);
    expect(result.tonePreservation).toBeGreaterThanOrEqual(0);
    expect(result.tonePreservation).toBeLessThanOrEqual(100);
    expect(result.intentPreservation).toBeGreaterThanOrEqual(0);
    expect(result.intentPreservation).toBeLessThanOrEqual(100);
    expect(result.meaningPreservation).toBeGreaterThanOrEqual(0);
    expect(result.meaningPreservation).toBeLessThanOrEqual(100);
    expect(result.overall).toBeGreaterThanOrEqual(0);
    expect(result.overall).toBeLessThanOrEqual(100);
  });

  it('tone preservation detects formality shift', () => {
    const formal = 'En effet, il convient de noter cependant que par conséquent.';
    const informal = 'Du coup en gros franchement genre truc bon alors là.';

    const result = computeStylePreservation({
      ...baseInput,
      originalText: formal,
      humanizedText: informal,
    });

    // TTR might be different
    expect(result.vocabularyPreservation).toBeGreaterThanOrEqual(0);
    // Tone should be low (went from formal to informal)
    expect(result.tonePreservation).toBeLessThanOrEqual(50);
  });
});