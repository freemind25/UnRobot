/**
 * QAF-0-B — Tests de validation du corpus N1.
 * Vérifie la structure, la taille, et les distributions.
 */
import { describe, it, expect } from "vitest";
import {
  CORPUS_N1_FULL,
  EXPECTED_N1_SIZE,
  getCorpusDistribution,
  getCorpusLangDistribution,
  getCorpusLabelDistribution,
} from "../datasets/n1/index";
import { CorpusTextSchema, countWords } from "../fixtures/corpus-schema";

describe("QAF-0-B : Corpus N1 validation", () => {
  it(`contient exactement ${EXPECTED_N1_SIZE} textes`, () => {
    expect(CORPUS_N1_FULL).toHaveLength(EXPECTED_N1_SIZE);
  });

  it("chaque texte passe le schéma Zod", () => {
    const errors: string[] = [];
    for (const t of CORPUS_N1_FULL) {
      const result = CorpusTextSchema.safeParse(t);
      if (!result.success) {
        errors.push(`${t.id}: ${result.error.issues.map((i) => i.message).join(", ")}`);
      }
    }
    expect(errors, `Textes invalides : ${errors.join("; ")}`).toHaveLength(0);
  });

  it("tous les IDs sont uniques", () => {
    const ids = CORPUS_N1_FULL.map((t) => t.id);
    const unique = new Set(ids);
    expect(unique.size).toBe(ids.length);
  });

  it("distribution par langue : ~60-80% FR, ~20-40% EN", () => {
    const dist = getCorpusLangDistribution(CORPUS_N1_FULL);
    const total = CORPUS_N1_FULL.length;
    const frPct = ((dist["fr"] || 0) / total) * 100;
    const enPct = ((dist["en"] || 0) / total) * 100;
    expect(frPct).toBeGreaterThanOrEqual(50);
    expect(frPct).toBeLessThanOrEqual(80);
    expect(enPct).toBeGreaterThanOrEqual(20);
    expect(enPct).toBeLessThanOrEqual(50);
  });

  it("chaque catégorie a au moins 1 texte", () => {
    const dist = getCorpusDistribution(CORPUS_N1_FULL);
    const expectedCategories = [
      "human", "ai", "hybrid", "academic", "technical",
      "journalism", "seo", "legal", "medical", "literature",
    ];
    for (const cat of expectedCategories) {
      expect(dist[cat], `catégorie "${cat}" vide`).toBeGreaterThanOrEqual(1);
    }
  });

  it("chaque texte a au moins 50 caractères", () => {
    for (const t of CORPUS_N1_FULL) {
      expect(t.text.length, `${t.id}: texte trop court (${t.text.length} chars)`).toBeGreaterThanOrEqual(50);
    }
  });

  it("les wordCount sont dans un ordre de grandeur raisonnable (±40%)", () => {
    for (const t of CORPUS_N1_FULL) {
      const actual = countWords(t.text);
      const ratio = actual / t.wordCount;
      expect(ratio, `${t.id}: wordCount=${t.wordCount} mais réel=${actual} (ratio=${ratio.toFixed(2)})`)
        .toBeGreaterThanOrEqual(0.6);
      expect(ratio, `${t.id}: wordCount=${t.wordCount} mais réel=${actual} (ratio=${ratio.toFixed(2)})`)
        .toBeLessThanOrEqual(1.4);
    }
  });
});