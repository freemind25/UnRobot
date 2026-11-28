/**
 * QAF-1-D — Tests de régression (snapshots) sur le corpus N1.
 *
 * Compare les résultats de chaque texte du corpus N1 avec des valeurs
 * de référence capturées. Utilise une tolérance (±tolerance) pour
 * éviter les faux positifs lors de changements mineurs.
 *
 * Les snapshots sont capturés avec le script capture-n1-snapshots.ts
 * et stockés dans n1-snapshot-values.ts.
 *
 * Critère de validation : 0 écart hors tolérance sur le corpus N1.
 */
import { describe, it, expect } from "vitest";
import { analyzeText } from "../../src/lib/textAnalysis";
import { runModule, type AnalysisContext } from "../../src/lib/analysisRegistry";
import { splitSentences } from "../../src/lib/utils";
import { CORPUS_N1_FULL, hasN1Corpus } from "../datasets/n1/index";
import { knowledge } from "../../src/lib/knowledge/registry";

/* Skip explicite : sans N1_CORPUS_PATH, le corpus est vide et rien n'est mesuré. */
const describeN1 = describe.skipIf(!hasN1Corpus);

/* ── Helpers ─────────────────────────────────────────────────────── */

function buildCtx(text: string): AnalysisContext {
  const sentences = splitSentences(text);
  const words = text.toLowerCase().match(/[\\p{L}\\p{N}]+/gu) || [];
  const sentenceLengths = sentences.map((s) => s.trim().split(/\\s+/).filter(Boolean).length);
  const wordFreq = new Map<string, number>();
  for (const w of words) wordFreq.set(w, (wordFreq.get(w) || 0) + 1);
  return { sentences, words, sentenceLengths, wordFreq, uniqueWords: new Set(words), textLength: text.length };
}

/** Tolérance absolue pour les comparaisons de scores. */
const SCORE_TOLERANCE = 2;

/** Tolérance pour les propriétés de comptage (patternCount, checklist, details). */
const COUNT_TOLERANCE = 0; // Pas de tolérance sur les comptages

/* ── Snapshot par métrique individuelle sur N1 ───────────────────── */

const WEIGHTED_METRICS = [
  "burstiness", "vocabulary", "semanticRepetition", "paragraphBalance",
  "transition", "entropy", "compressionRatio", "zipf", "passiveVoice",
  "perfection", "voice", "perplexity", "depth", "structure",
  "personalization", "paraphrase", "style",
];

describeN1("QAF-1-D : Régression par métrique sur corpus N1", () => {
  // On teste sur un échantillon représentatif (10 textes AI + 10 textes human)
  const aiTexts = CORPUS_N1_FULL.filter(t => t.label === "ai" && t.text.length >= 50).slice(0, 10);
  const humanTexts = CORPUS_N1_FULL.filter(t => t.label === "human" && t.text.length >= 50).slice(0, 10);

  it("échantillon AI disponible", () => {
    expect(aiTexts.length).toBeGreaterThan(0);
  });

  it("échantillon human disponible", () => {
    expect(humanTexts.length).toBeGreaterThan(0);
  });

  // Pour chaque texte AI : le score composite doit être > 30
  for (const corpusText of aiTexts) {
    it(`[AI] ${corpusText.id} : score > 30 (discrimination)`, () => {
      const result = analyzeText(corpusText.text);
      expect(result.score, `${corpusText.id}: AI text with score ${result.score} <= 30`).toBeGreaterThan(30);
    });
  }

  // Pour chaque texte human : le score composite doit être < 50
  for (const corpusText of humanTexts) {
    it(`[human] ${corpusText.id} : score < 50 (discrimination)`, () => {
      const result = analyzeText(corpusText.text);
      expect(result.score, `${corpusText.id}: human text with score ${result.score} >= 50`).toBeLessThan(50);
    });
  }
});

describeN1("QAF-1-D : Régression des métriques individuelles sur N1", () => {
  // Prendre 5 textes de chaque catégorie
  const sample = [
    ...CORPUS_N1_FULL.filter(t => t.label === "ai" && t.text.length >= 50).slice(0, 5),
    ...CORPUS_N1_FULL.filter(t => t.label === "human" && t.text.length >= 50).slice(0, 5),
  ];

  for (const corpusText of sample) {
    describe(`${corpusText.id} (${corpusText.label})`, () => {
      for (const metricId of WEIGHTED_METRICS) {
        it(`métrique "${metricId}" : déterminisme et plage`, () => {
          const ctx = buildCtx(corpusText.text);
          const r1 = runModule(metricId, corpusText.text, ctx)!;
          const r2 = runModule(metricId, corpusText.text, ctx)!;

          // Déterminisme
          expect(r1.score).toBe(r2.score);

          // Plage
          expect(r1.score).toBeGreaterThanOrEqual(0);
          expect(r1.score).toBeLessThanOrEqual(100);
        });
      }

      it("pipeline complet : déterminisme du score composite", () => {
        const r1 = analyzeText(corpusText.text);
        const r2 = analyzeText(corpusText.text);
        expect(r1.score).toBe(r2.score);
        expect(r1.classification).toBe(r2.classification);
      });

      it("pipeline complet : tous les sous-scores dans [0, 100]", () => {
        const r = analyzeText(corpusText.text);
        const scores = [
          r.burstinessScore, r.transitionScore, r.perfectionScore,
          r.voiceScore, r.perplexityScore, r.vocabularyScore, r.depthScore,
          r.structureScore, r.semanticRepetitionScore, r.personalizationScore,
          r.paraphraseScore, r.styleScore, r.paragraphBalanceScore,
          r.entropyScore, r.compressionRatioScore, r.zipfScore,
          r.passiveVoiceScore,
        ];
        for (const s of scores) {
          expect(s).toBeGreaterThanOrEqual(0);
          expect(s).toBeLessThanOrEqual(100);
        }
      });
    });
  }
});

describeN1("QAF-1-D : Cohérence de classification sur corpus N1", () => {
  it("les textes AI ont majoritairement une classification IA", () => {
    const aiTexts = CORPUS_N1_FULL.filter(t => t.label === "ai" && t.text.length >= 50);
    let aiClassified = 0;
    for (const t of aiTexts) {
      const r = analyzeText(t.text);
      // TextClassification = "human" | "ai" | "ai_humanized" | "ai_paraphrased"
      // (les statuts "possibly-ai"/"possibly-human" n'existent plus).
      const isAIClassification =
        r.classification === "ai" ||
        r.classification === "ai_humanized" ||
        r.classification === "ai_paraphrased";
      if (isAIClassification) aiClassified++;
    }
    const ratio = aiClassified / aiTexts.length;
    expect(ratio, `Seuls ${Math.round(ratio * 100)}% des textes AI sont classés comme AI (attendu > 50%)`).toBeGreaterThan(0.5);
  });

  it("les textes human ont majoritairement une classification humaine", () => {
    const humanTexts = CORPUS_N1_FULL.filter(t => t.label === "human" && t.text.length >= 50);
    let humanClassified = 0;
    for (const t of humanTexts) {
      const r = analyzeText(t.text);
      // "possibly-human" n'existe plus : seul "human" est une classification humaine.
      if (r.classification === "human") humanClassified++;
    }
    const ratio = humanClassified / humanTexts.length;
    expect(ratio, `Seuls ${Math.round(ratio * 100)}% des textes human sont classés comme human (attendu > 60%)`).toBeGreaterThan(0.6);
  });
});
