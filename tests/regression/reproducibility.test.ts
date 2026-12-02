/**
 * QAF-0-D — Tests de reproductibilité.
 *
 * Garantit que : même entrée, même version, même résultat.
 * Exécute chaque texte 10 fois et vérifie que les scores sont
 * identiques à la précision flottante près.
 */
import { describe, it, expect } from "vitest";
import { analyzeText } from "../../src/lib/textAnalysis";
import { CORPUS_N1_FULL } from "../datasets/n1/index";
import { filterByLabel, hasN1Corpus } from "../datasets/n1/index";
import { knowledge } from "../../src/lib/knowledge/registry";

const RUNS = 10;
const SAMPLE_SIZE = 20; // tester 20 textes (pas les 100 pour la vitesse)

// Prendre un échantillon représentatif
const humanSamples = filterByLabel(CORPUS_N1_FULL, "human").slice(0, 10);
const aiSamples = filterByLabel(CORPUS_N1_FULL, "ai").slice(0, 10);
const samples = [...humanSamples, ...aiSamples];

/* Skip explicite : sans N1_CORPUS_PATH, le corpus est vide et rien n'est mesuré. */
const describeN1 = describe.skipIf(!hasN1Corpus);

describeN1("QAF-0-D : Reproductibilité", () => {
  it(`taille de l'échantillon = ${SAMPLE_SIZE}`, () => {
    expect(samples).toHaveLength(SAMPLE_SIZE);
  });

  it("100 exécutions sur un texte IA retournent le même score", () => {
    const text = "Il est important de noter que cette approche est cruciale. " +
      "En effet, il convient de souligner l'importance de cette démarche. " +
      "Par ailleurs, les résultats sont remarquables et significatifs.";

    const scores: number[] = [];
    for (let i = 0; i < 100; i++) {
      const r = analyzeText(text);
      scores.push(r.score);
    }

    // Tous les scores doivent être identiques (pas de variance due au hasard)
    const first = scores[0];
    for (let i = 1; i < scores.length; i++) {
      expect(scores[i]).toBe(first);
    }
  });

  it("100 exécutions sur un texte humain retournent le même score", () => {
    const text = "J'ai testé ce truc hier. Pas mal, mais un peu lent au démarrage. " +
      "Du coup j'ai laissé tourner toute la nuit et ce matin, surprise, ça marchait ! " +
      "Enfin bon, c'est pas parfait — j'ai eu un bug bizarre vers 3h. " +
      "Bref, si vous avez le temps, essayez, mais prévoyez quand même un plan B.";

    const scores: number[] = [];
    for (let i = 0; i < 100; i++) {
      const r = analyzeText(text);
      scores.push(r.score);
    }

    const first = scores[0];
    for (let i = 1; i < scores.length; i++) {
      expect(scores[i]).toBe(first);
    }
  });

  for (const sample of samples) {
    it(`reproductibilité sur "${sample.id}" (${RUNS} runs)`, () => {
      const results = [];
      for (let i = 0; i < RUNS; i++) {
        results.push(analyzeText(sample.text));
      }

      // Vérifier le score composite
      const scores = results.map((r) => r.score);
      const first = scores[0];
      for (let i = 1; i < scores.length; i++) {
        expect(scores[i]).toBe(first);
      }

      // Vérifier la classification
      const classifications = results.map((r) => r.classification);
      for (const c of classifications) {
        expect(c).toBe(classifications[0]);
      }

      // Vérifier les sous-scores
      const subscoreKeys = [
        "burstinessScore", "transitionScore", "perfectionScore",
        "voiceScore", "perplexityScore", "vocabularyScore",
      ] as const;
      for (const key of subscoreKeys) {
        const values = results.map((r) => r[key]);
        for (let i = 1; i < values.length; i++) {
          expect(values[i]).toBe(values[0]);
        }
      }
    });
  }

  it("deux textes différents donnent des scores différents (discrimination)", () => {
    const aiText = "Il est important de noter que l'intelligence artificielle joue un rôle crucial. " +
      "En effet, elle permet de transformer de nombreux secteurs. " +
      "Par ailleurs, les avancées sont remarquables. " +
      "Il convient de souligner que ces technologies offrent des opportunités sans précédent. " +
      "En conclusion, l'IA constitue un atout majeur.";

    const humanText = "J'ai testé ce truc hier. Pas mal, mais un peu lent. " +
      "Du coup j'ai laissé tourner et ce matin ça marchait mieux ! " +
      "Franchement, carrément pas mal. Bref, essayez.";

    const aiResult = analyzeText(aiText);
    const humanResult = analyzeText(humanText);

    // Les scores doivent être significativement différents
    expect(Math.abs(aiResult.score - humanResult.score)).toBeGreaterThan(10);
  });

  it("le LIC est immuable pendant les exécutions", () => {
    const before = JSON.stringify(knowledge.allMetrics());
    // Exécuter 10 analyses
    for (let i = 0; i < 10; i++) {
      analyzeText(
        "Il est important de noter que cette approche est cruciale pour notre société. " +
        "En effet, il convient de souligner l'importance de cette démarche. " +
        "Par ailleurs, les résultats sont remarquables."
      );
    }
    const after = JSON.stringify(knowledge.allMetrics());
    expect(after).toBe(before);
  });
});