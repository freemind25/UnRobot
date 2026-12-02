/**
 * QAF-1-E — Tests d'explicabilité.
 *
 * Garantit que chaque score est accompagné de :
 * - Au moins une preuve (evidence) textuelle
 * - Une explication en langage naturel
 * - Une recommandation actionnable (pour les sévérités high)
 * - Un indicateur de confiance > 0
 *
 * Testé sur un échantillon de 50 textes du corpus N1.
 * Critère de validation : 0 score orphelin sur l'échantillon.
 */
import { describe, it, expect } from "vitest";
import { analyzeText } from "../../src/lib/textAnalysis";
import { CORPUS_N1_FULL, hasN1Corpus } from "../datasets/n1/index";

/* Skip explicite : sans N1_CORPUS_PATH, le corpus est vide et rien n'est mesuré. */
const describeN1 = describe.skipIf(!hasN1Corpus);

/* ── Échantillon de 50 textes ────────────────────────────────────── */

const SAMPLE_SIZE = 50;
const sample = CORPUS_N1_FULL
  .filter(t => t.text.length >= 50)
  .slice(0, SAMPLE_SIZE);

/* ══════════════════════════════════════════════════════════════════
   EXPLICABILITÉ : règles générales
   ══════════════════════════════════════════════════════════════════ */

describeN1("QAF-1-E : Explicabilité — règles générales sur 50 textes", () => {
  it("50 textes sont disponibles pour le test", () => {
    expect(sample.length).toBeGreaterThanOrEqual(SAMPLE_SIZE);
  });

  const _orphanedScores = 0;
  let totalTexts = 0;

  for (const corpusText of sample) {
    describe(`${corpusText.id} (${corpusText.label})`, () => {
      let result: ReturnType<typeof analyzeText>;

      it("analyse sans erreur", () => {
        result = analyzeText(corpusText.text);
        expect(result).toBeDefined();
        totalTexts++;
      });

      it("si score > 0, au moins 1 détail est présent (preuve)", () => {
        if (result.score > 0) {
          expect(result.details.length, `${corpusText.id}: score=${result.score} mais 0 détails (score orphelin)`).toBeGreaterThan(0);
        }
      });

      it("chaque détail a une catégorie non vide", () => {
        for (const d of result.details) {
          expect(d.category, `${corpusText.id}: détail sans catégorie`).toBeTruthy();
        }
      });

      it("chaque détail a un issue non vide", () => {
        for (const d of result.details) {
          expect(d.issue, `${corpusText.id}: détail sans issue`).toBeTruthy();
          expect(d.issue.length, `${corpusText.id}: issue trop court`).toBeGreaterThan(3);
        }
      });

      it("chaque détail a une sévérité valide", () => {
        for (const d of result.details) {
          expect(["low", "medium", "high"]).toContain(d.severity);
        }
      });

      it("détails high severity ont une recommendation", () => {
        for (const d of result.details) {
          if (d.severity === "high") {
            expect(d.recommendation, `${corpusText.id}: high detail "${d.category}" sans recommendation`).toBeDefined();
            expect(d.recommendation!.length, `${corpusText.id}: recommendation trop courte`).toBeGreaterThan(3);
          }
        }
      });

      it("détails high severity ont une confiance > 0", () => {
        for (const d of result.details) {
          if (d.severity === "high") {
            expect(d.confidence, `${corpusText.id}: high detail "${d.category}" sans confidence`).toBeDefined();
            expect(d.confidence!, `${corpusText.id}: high detail "${d.category}" confidence=0`).toBeGreaterThan(0);
          }
        }
      });

      it("chaque détail a une explication", () => {
        for (const d of result.details) {
          expect(d.explanation, `${corpusText.id}: détail sans explication`).toBeDefined();
          expect(d.explanation!.length, `${corpusText.id}: explication trop courte`).toBeGreaterThan(10);
        }
      });

      it("impact est 'high' si severity est 'high'", () => {
        for (const d of result.details) {
          if (d.severity === "high") {
            expect(d.impact, `${corpusText.id}: high severity sans high impact`).toBe("high");
          }
        }
      });

      it("checklist est non vide si texte analysé", () => {
        if (result.score > 0) {
          expect(result.checklist.length, `${corpusText.id}: score>0 mais checklist vide`).toBeGreaterThan(0);
        }
      });

      it("chaque item de checklist a label et passed", () => {
        for (const item of result.checklist) {
          expect(item.label).toBeTruthy();
          expect(typeof item.passed).toBe("boolean");
        }
      });

      it("classificationLabel est non vide", () => {
        expect(result.classificationLabel).toBeTruthy();
        expect(result.classificationLabel.length).toBeGreaterThan(3);
      });
    });
  }
});

describeN1("QAF-1-E : Synthèse explicabilité", () => {
  it("0 score orphelin sur l'échantillon complet", () => {
    let orphaned = 0;
    for (const corpusText of sample) {
      const r = analyzeText(corpusText.text);
      if (r.score > 0 && r.details.length === 0) {
        orphaned++;
      }
    }
    expect(orphaned, `${orphaned} textes avec score orphelin sur ${sample.length}`).toBe(0);
  });

  it("tous les textes ont une classificationLabel descriptive", () => {
    for (const corpusText of sample) {
      const r = analyzeText(corpusText.text);
      expect(r.classificationLabel.length).toBeGreaterThan(5);
    }
  });
});