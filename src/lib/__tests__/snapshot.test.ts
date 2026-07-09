/**
 * Sprint 7 — Tests de non-régression par snapshot.
 *
 * Chaque texte du corpus est analysé et ses scores sont comparés
 * aux valeurs de référence capturées. Un refactoring qui change
 * un score fera échouer ces tests.
 */
import { describe, it, expect } from "vitest";
import { analyzeText } from "../textAnalysis";
import type { AIAnalysisResult } from "../textAnalysis";
import { SNAPSHOT_CORPUS, LONG_TEXT } from "./corpus";

/* ── Valeurs de référence (capturées le 2026-07-03) ──────────── */

interface Snapshot {
  score: number;
  burstiness: number;
  vocabulary: number;
  transition: number;
  perfection: number;
  voice: number;
  perplexity: number;
  depth: number;
  structure: number;
  semanticRepetition: number;
  personalization: number;
  paraphrase: number;
  style: number;
  paragraphBalance: number;
  entropy: number;
  compressionRatio: number;
  zipf: number;
  passiveVoice: number;
  humanization: number;
  sucks: number;
  patternCount: number;
  classification: string;
  details: number;
  checklist: number;
}

const SNAPSHOTS: Record<string, Snapshot> = {
  "fr-ai-typical": { score: 82, burstiness: 48, vocabulary: 19, transition: 100, perfection: 100, voice: 100, perplexity: 59, depth: 87, structure: 6, semanticRepetition: 0, personalization: 95, paraphrase: 0, style: 25, paragraphBalance: 0, entropy: 3, compressionRatio: 0, zipf: 71, passiveVoice: 100, humanization: 18, sucks: 54, patternCount: 5, classification: "ai", details: 11, checklist: 9 },
  "fr-human-natural": { score: 25, burstiness: 15, vocabulary: 16, transition: 0, perfection: 12, voice: 0, perplexity: 29, depth: 43, structure: 8, semanticRepetition: 0, personalization: 70, paraphrase: 0, style: 25, paragraphBalance: 0, entropy: 2, compressionRatio: 4, zipf: 68, passiveVoice: 60, humanization: 75, sucks: 97, patternCount: 1, classification: "human", details: 3, checklist: 9 },
  "fr-short": { score: 0, burstiness: 0, vocabulary: 0, transition: 0, perfection: 0, voice: 0, perplexity: 0, depth: 0, structure: 0, semanticRepetition: 0, personalization: 0, paraphrase: 0, style: 0, paragraphBalance: 0, entropy: 0, compressionRatio: 0, zipf: 0, passiveVoice: 0, humanization: 100, sucks: 0, patternCount: 0, classification: "human", details: 0, checklist: 0 },
  "fr-empty": { score: 0, burstiness: 0, vocabulary: 0, transition: 0, perfection: 0, voice: 0, perplexity: 0, depth: 0, structure: 0, semanticRepetition: 0, personalization: 0, paraphrase: 0, style: 0, paragraphBalance: 0, entropy: 0, compressionRatio: 0, zipf: 0, passiveVoice: 0, humanization: 100, sucks: 0, patternCount: 0, classification: "human", details: 0, checklist: 0 },
  "fr-mixed": { score: 53, burstiness: 28, vocabulary: 17, transition: 60, perfection: 56, voice: 70, perplexity: 59, depth: 65, structure: 0, semanticRepetition: 0, personalization: 90, paraphrase: 0, style: 25, paragraphBalance: 0, entropy: 3, compressionRatio: 0, zipf: 65, passiveVoice: 60, humanization: 47, sucks: 69, patternCount: 3, classification: "human", details: 8, checklist: 9 },
  "fr-academic-ai": { score: 74, burstiness: 49, vocabulary: 22, transition: 90, perfection: 100, voice: 100, perplexity: 59, depth: 60, structure: 8, semanticRepetition: 0, personalization: 85, paraphrase: 0, style: 50, paragraphBalance: 0, entropy: 4, compressionRatio: 4, zipf: 73, passiveVoice: 100, humanization: 26, sucks: 58, patternCount: 4, classification: "ai", details: 10, checklist: 9 },
  "fr-ai-humanized": { score: 22, burstiness: 0, vocabulary: 18, transition: 0, perfection: 56, voice: 0, perplexity: 52, depth: 100, structure: 0, semanticRepetition: 0, personalization: 90, paraphrase: 0, style: 0, paragraphBalance: 0, entropy: 3, compressionRatio: 6, zipf: 68, passiveVoice: 0, humanization: 78, sucks: 81, patternCount: 0, classification: "human", details: 3, checklist: 9 },
  "en-ai-typical": { score: 58, burstiness: 19, vocabulary: 19, transition: 0, perfection: 100, voice: 100, perplexity: 38, depth: 60, structure: 0, semanticRepetition: 0, personalization: 85, paraphrase: 0, style: 25, paragraphBalance: 0, entropy: 2, compressionRatio: 2, zipf: 72, passiveVoice: 100, humanization: 42, sucks: 63, patternCount: 4, classification: "human", details: 9, checklist: 9 },
  "en-human-natural": { score: 20, burstiness: 13, vocabulary: 9, transition: 0, perfection: 100, voice: 0, perplexity: 12, depth: 0, structure: 0, semanticRepetition: 0, personalization: 79, paraphrase: 0, style: 25, paragraphBalance: 0, entropy: 1, compressionRatio: 0, zipf: 54, passiveVoice: 0, humanization: 80, sucks: 89, patternCount: 2, classification: "human", details: 4, checklist: 9 },
};

/** Champs à vérifier (tous les sous-scores + méta). */
const SCORE_FIELDS: (keyof Snapshot)[] = [
  "score", "burstiness", "vocabulary", "transition", "perfection", "voice",
  "perplexity", "depth", "structure", "semanticRepetition", "personalization",
  "paraphrase", "style", "paragraphBalance", "entropy", "compressionRatio",
  "zipf", "passiveVoice", "humanization", "sucks", "patternCount",
];

/* ── Helpers ──────────────────────────────────────────────────── */

/** Mappe un nom de snapshot vers la propriété correspondante du résultat. */
const RESULT_KEYS: Record<string, keyof AIAnalysisResult> = {
  score: "score",
  burstiness: "burstinessScore",
  vocabulary: "vocabularyScore",
  transition: "transitionScore",
  perfection: "perfectionScore",
  voice: "voiceScore",
  perplexity: "perplexityScore",
  depth: "depthScore",
  structure: "structureScore",
  semanticRepetition: "semanticRepetitionScore",
  personalization: "personalizationScore",
  paraphrase: "paraphraseScore",
  style: "styleScore",
  paragraphBalance: "paragraphBalanceScore",
  entropy: "entropyScore",
  compressionRatio: "compressionRatioScore",
  zipf: "zipfScore",
  passiveVoice: "passiveVoiceScore",
  humanization: "humanizationScore",
  sucks: "sucksScore",
  patternCount: "patternCount",
};

function assertSnapshot(result: AIAnalysisResult, snap: Snapshot, id: string) {
  for (const field of SCORE_FIELDS) {
    const key = RESULT_KEYS[field];
    const actual = result[key] as number;
    const expected = snap[field] as number;
    expect(actual, `[${id}] ${field}: expected ~${expected}, got ${actual}`).toBe(expected);
  }
  expect(result.classification).toBe(snap.classification);
  expect(result.details.length).toBe(snap.details);
  expect(result.checklist.length).toBe(snap.checklist);
}

/* ── Tests ────────────────────────────────────────────────────── */

describe("snapshot: non-régression", () => {
  for (const { id, text } of SNAPSHOT_CORPUS) {
    it(`${id}: scores stables`, () => {
      const result = analyzeText(text);
      const snap = SNAPSHOTS[id];
      expect(snap, `Snapshot manquant pour "${id}"`).toBeDefined();
      assertSnapshot(result, snap, id);
    });
  }
});

describe("snapshot: cohérence des signaux", () => {
  it("IA typique > humain naturel (FR)", () => {
    const ai = analyzeText(SNAPSHOT_CORPUS[0].text);
    const human = analyzeText(SNAPSHOT_CORPUS[1].text);
    expect(ai.score).toBeGreaterThan(human.score + 20);
  });

  it("texte court retourne score 0", () => {
    expect(analyzeText("court").score).toBe(0);
    expect(analyzeText("").score).toBe(0);
  });

  it("texte vide retourne classification human", () => {
    expect(analyzeText("").classification).toBe("human");
  });

  it("tous les scores sont dans [0, 100]", () => {
    const r = analyzeText(SNAPSHOT_CORPUS[0].text);
    const scores: number[] = [
      r.score, r.burstinessScore, r.transitionScore, r.perfectionScore,
      r.voiceScore, r.perplexityScore, r.vocabularyScore, r.depthScore,
      r.structureScore, r.semanticRepetitionScore, r.personalizationScore,
      r.paraphraseScore, r.styleScore, r.paragraphBalanceScore,
      r.entropyScore, r.compressionRatioScore, r.zipfScore,
      r.passiveVoiceScore, r.humanizationScore, r.sucksScore,
    ];
    for (const s of scores) {
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThanOrEqual(100);
    }
  });

  it("texte mixte est entre IA et humain", () => {
    const mixed = analyzeText(SNAPSHOT_CORPUS[4].text); // fr-mixed
    const ai = analyzeText(SNAPSHOT_CORPUS[0].text);
    const human = analyzeText(SNAPSHOT_CORPUS[1].text);
    expect(mixed.score).toBeGreaterThan(human.score);
    expect(mixed.score).toBeLessThan(ai.score);
  });
});

describe("snapshot: performance et limites", () => {
  it("texte long (200 paragraphes) ne crashe pas", () => {
    const r = analyzeText(LONG_TEXT);
    expect(r.score).toBeGreaterThanOrEqual(0);
    expect(r.score).toBeLessThanOrEqual(100);
  });

  it("texte avec caractères spéciaux ne crashe pas", () => {
    const r = analyzeText("C'est un test avec des « guillemets » et des — tirets — et des… points de suspension.");
    expect(r.score).toBeGreaterThanOrEqual(0);
  });

  it("texte avec sauts de ligne ne crashe pas", () => {
    const r = analyzeText("Première ligne.\n\nDeuxième paragraphe.\n\nTroisième paragraphe avec plus de contenu pour tester la robustesse.");
    expect(r.score).toBeGreaterThanOrEqual(0);
  });

  it("texte tout majuscules ne crashe pas", () => {
    const r = analyzeText("CECI EST UN TEXTE EN MAJUSCULES POUR TESTER LA ROBUSTESSE DU MOTEUR D'ANALYSE FACE AUX CAS LIMITES.");
    expect(r.score).toBeGreaterThanOrEqual(0);
  });

  it("texte avec chiffres ne crashe pas", () => {
    const r = analyzeText("En 2024, le marché a atteint 2,3 milliards d'euros, soit une croissance de 15% par rapport aux 1,9 milliard de 2023. Le secteur emploie 4 500 personnes.");
    expect(r.score).toBeGreaterThanOrEqual(0);
  });
});