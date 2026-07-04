/**
 * QAF-2 — Tests de performance (benchmarks) du moteur d'analyse.
 *
 * Cibles :
 *   - Analyse complète < 100ms par paragraphe (texte de 200 paragraphes)
 *   - Tokenisation < 5ms pour 1000 mots
 *   - MinHash signature < 10ms pour 500 shingles
 *   - Pipeline complet (tokenize + analyze + humanize) < 200ms pour texte moyen
 */

import { describe, it, expect } from "vitest";
import { analyzeText } from "../textAnalysis";
import { performHumanize } from "../humanizer";
import { tokenize, extractShingles } from "../plagiarism/shingles";
import { computeMinHashSignature, estimateJaccard, winnow, buildTfIdfVector } from "../plagiarism/minhash";
import { runModule, type AnalysisContext } from "../analysisRegistry";
import { splitSentences } from "../utils";

/* ── Helpers ──────────────────────────────────────────────────── */

function buildCtx(text: string): AnalysisContext {
  const sentences = splitSentences(text);
  const words = text.toLowerCase().match(/\b[\wàâäéèêëîïôöùûüç]+\b/gi) || [];
  const sentenceLengths = sentences.map((s) => s.trim().split(/\s+/).filter(Boolean).length);
  const wordFreq = new Map<string, number>();
  for (const w of words) wordFreq.set(w, (wordFreq.get(w) || 0) + 1);
  return { sentences, words, sentenceLengths, wordFreq, uniqueWords: new Set(words), textLength: text.length };
}

function bench(fn: () => void, runs = 10): { meanMs: number; minMs: number; maxMs: number } {
  const times: number[] = [];
  // Warmup
  fn();
  for (let i = 0; i < runs; i++) {
    const start = performance.now();
    fn();
    times.push(performance.now() - start);
  }
  const mean = times.reduce((a, b) => a + b, 0) / times.length;
  return {
    meanMs: Math.round(mean * 100) / 100,
    minMs: Math.round(Math.min(...times) * 100) / 100,
    maxMs: Math.round(Math.max(...times) * 100) / 100,
  };
}

/* ── Textes de test ──────────────────────────────────────────── */

const SHORT_TEXT = "Il est important de noter que cette approche est cruciale. En effet, elle permet d'analyser les données.";

const MEDIUM_TEXT = Array.from({ length: 20 }, (_, i) =>
  `Paragraphe numéro ${i + 1}. ${i % 3 === 0 ? "Il est important de noter que" : "On peut dire que"} ` +
  `ce contenu sert à vérifier le bon fonctionnement du moteur d'analyse sur des textes de taille moyenne.`
).join("\n\n");

const LONG_TEXT = Array.from({ length: 200 }, (_, i) =>
  `Paragraphe numéro ${i + 1}. ${i % 3 === 0 ? "Il est important de noter que" : "On peut dire que"} ` +
  `ce contenu sert à vérifier le bon fonctionnement du moteur d'analyse sur des textes de grande taille.`
).join("\n\n");

const VERY_LONG_TEXT = Array.from({ length: 500 }, (_, i) =>
  `Paragraphe numéro ${i + 1}. ${i % 3 === 0 ? "Il est important de noter que" : "On peut dire que"} ` +
  `ce contenu sert à vérifier la capacité du moteur à traiter des volumes importants de texte.`
).join("\n\n");

/* ══════════════════════════════════════════════════════════════════
 *  BENCHMARKS — Tokenisation
 * ══════════════════════════════════════════════════════════════════ */

describe("Performance — Tokenisation", () => {
  it("1000 mots : < 5ms", () => {
    const text = Array.from({ length: 1000 }, () => "mot").join(" ");
    const result = bench(() => tokenize(text), 20);
    expect(result.meanMs, `tokenize 1000mots: ${result.meanMs}ms (limite: 5ms)`).toBeLessThan(5);
  });

  it("10000 mots : < 20ms", () => {
    const text = Array.from({ length: 10000 }, () => "mot").join(" ");
    const result = bench(() => tokenize(text), 10);
    expect(result.meanMs, `tokenize 10000mots: ${result.meanMs}ms (limite: 20ms)`).toBeLessThan(20);
  });

  it("extraction shingles 3-gram 1000mots : < 10ms", () => {
    const text = Array.from({ length: 1000 }, (_, i) => `mot${i % 100}`).join(" ");
    const result = bench(() => extractShingles(text, 3), 20);
    expect(result.meanMs, `shingles 1000mots: ${result.meanMs}ms (limite: 10ms)`).toBeLessThan(10);
  });
});

/* ══════════════════════════════════════════════════════════════════
 *  BENCHMARKS — MinHash / Winnowing / TF-IDF
 * ══════════════════════════════════════════════════════════════════ */

describe("Performance — MinHash / Plagiarism", () => {
  it("MinHash 128 hash functions, 500 shingles : < 10ms", () => {
    const shingles = Array.from({ length: 500 }, (_, i) => `shingle_${i % 200}`);
    const result = bench(() => computeMinHashSignature(shingles, 128), 20);
    expect(result.meanMs, `MinHash 128h/500s: ${result.meanMs}ms (limite: 10ms)`).toBeLessThan(10);
  });

  it("Winnowing 500 shingles : < 5ms", () => {
    const shingles = Array.from({ length: 500 }, (_, i) => `shingle_${i % 200}`);
    const result = bench(() => winnow(shingles, 4), 20);
    expect(result.meanMs, `winnow 500s: ${result.meanMs}ms (limite: 5ms)`).toBeLessThan(5);
  });

  it("TF-IDF vector 1000 tokens : < 5ms", () => {
    const tokens = Array.from({ length: 1000 }, (_, i) => `mot${i % 200}`);
    const result = bench(() => buildTfIdfVector(tokens), 20);
    expect(result.meanMs, `tfidf 1000t: ${result.meanMs}ms (limite: 5ms)`).toBeLessThan(5);
  });

  it("Jaccard estimation 128-fingerprints : < 1ms", () => {
    const { signature: s1 } = computeMinHashSignature(
      Array.from({ length: 200 }, (_, i) => `shingle_${i}`), 128
    );
    const { signature: s2 } = computeMinHashSignature(
      Array.from({ length: 200 }, (_, i) => `shingle_${i + 50}`), 128
    );
    const result = bench(() => estimateJaccard(s1, s2), 50);
    expect(result.meanMs, `jaccard 128h: ${result.meanMs}ms (limite: 1ms)`).toBeLessThan(1);
  });
});

/* ══════════════════════════════════════════════════════════════════
 *  BENCHMARKS — Analyse complète
 * ══════════════════════════════════════════════════════════════════ */

describe("Performance — Analyse complète", () => {
  it("texte court (~50 mots) : < 10ms", () => {
    const result = bench(() => analyzeText(SHORT_TEXT), 30);
    expect(result.meanMs, `analyse court: ${result.meanMs}ms (limite: 10ms)`).toBeLessThan(10);
  });

  it("texte moyen (~400 mots) : < 30ms", () => {
    const result = bench(() => analyzeText(MEDIUM_TEXT), 20);
    expect(result.meanMs, `analyse moyen: ${result.meanMs}ms (limite: 30ms)`).toBeLessThan(30);
  });

  it("texte long (~4000 mots, 200§) : < 200ms", () => {
    const result = bench(() => analyzeText(LONG_TEXT), 10);
    expect(result.meanMs, `analyse long: ${result.meanMs}ms (limite: 200ms)`).toBeLessThan(200);
  });

  it("texte très long (~10000 mots, 500§) : < 1000ms", () => {
    const result = bench(() => analyzeText(VERY_LONG_TEXT), 5);
    expect(result.meanMs, `analyse très long: ${result.meanMs}ms (limite: 1000ms)`).toBeLessThan(1000);
  });

  it("cible : < 1ms par paragraphe (200§)", () => {
    const result = bench(() => analyzeText(LONG_TEXT), 5);
    const msPerParagraph = result.meanMs / 200;
    expect(msPerParagraph, `${msPerParagraph.toFixed(2)}ms/§ (limite: 1ms/§)`).toBeLessThan(1);
  });
});

/* ══════════════════════════════════════════════════════════════════
 *  BENCHMARKS — Humanisation
 * ══════════════════════════════════════════════════════════════════ */

describe("Performance — Humanisation", () => {
  it("texte moyen (~400 mots) : < 50ms", () => {
    const result = bench(() => performHumanize(MEDIUM_TEXT, { intensity: "light", mode: "naturel" }), 10);
    expect(result.meanMs, `humanize moyen: ${result.meanMs}ms (limite: 50ms)`).toBeLessThan(50);
  });
});

/* ══════════════════════════════════════════════════════════════════
 *  BENCHMARKS — Modules individuels
 * ══════════════════════════════════════════════════════════════════ */

describe("Performance — Modules individuels", () => {
  const moduleIds = [
    "burstiness", "vocabulary", "semanticRepetition", "paragraphBalance",
    "transition", "entropy", "compressionRatio", "zipf", "passiveVoice",
    "perfection", "voice", "perplexity", "depth", "structure",
    "personalization", "paraphrase", "style",
  ];

  for (const id of moduleIds) {
    it(`module "${id}" sur texte moyen : < 5ms`, () => {
      const ctx = buildCtx(MEDIUM_TEXT);
      const result = bench(() => runModule(id, MEDIUM_TEXT, ctx), 20);
      expect(result.meanMs, `${id}: ${result.meanMs}ms (limite: 5ms)`).toBeLessThan(5);
    });
  }
});

/* ══════════════════════════════════════════════════════════════════
 *  MÉMOIRE — Pas de fuite sur analyse répétée
 * ══════════════════════════════════════════════════════════════════ */

describe("Performance — Stabilité mémoire", () => {
  it("100 analyses successives ne crashe pas et restent cohérentes", () => {
    let lastScore = -1;
    let allSame = true;
    for (let i = 0; i < 100; i++) {
      const r = analyzeText(MEDIUM_TEXT);
      if (lastScore >= 0 && r.score !== lastScore) allSame = false;
      lastScore = r.score;
    }
    expect(allSame).toBe(true); // Déterministe
    expect(lastScore).toBeGreaterThanOrEqual(0);
  });
});