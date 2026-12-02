import { describe, it, expect } from "vitest";
import { analyzeRetrievalComposition, modRetrievalComposition } from "../modRetrievalComposition";

const FACTUAL_TEXT = Array(10).fill(
  "En 2020, 45% des utilisateurs ont signale un probleme. Le 12 janvier 2021, selon l'etude " +
  "de Martin Dupont, 3 millions de personnes etaient concernees. En effet, les resultats publies " +
  "en 2022 confirment une baisse de 12%. Par consequent, le rapport de l'INSEE indique 78 cas. " +
  "« Ce chiffre est exact », affirme la direction dans un communique de 2023.",
).join(" ");

const CREATIVE_TEXT =
  "J'imagine un ciel comme une mer renversee, fascinant et etonnant ! Pourquoi pas ? " +
  "Nous ressentons cette joie incroyable, pareille a une vague. Prenons le temps de rever. " +
  "Franchement, c'est passionnant : mon cœur s'emballe, ma tete tourne, notre monde change.";

describe("analyzeRetrievalComposition", () => {
  it("returns a neutral profile for short text", () => {
    expect(analyzeRetrievalComposition("Trop court.")).toEqual({
      retrievalScore: 50,
      compositionScore: 50,
      ratio: 0.5,
      signals: [],
      comment: "Texte trop court pour l'analyse retrieval/composition.",
    });
  });

  it("detects a retrieval-dominant text", () => {
    const result = analyzeRetrievalComposition(FACTUAL_TEXT);

    expect(result.signals).toHaveLength(5);
    expect(result.retrievalScore).toBeGreaterThan(result.compositionScore);
    expect(result.ratio).toBeGreaterThan(0.5);
    expect(result.comment).toContain("retrieval");
    expect(result.signals[0]).toMatchObject({ type: "retrieval", label: "Marqueurs factuels" });
    expect(result.signals[0].value).toBeGreaterThan(0);
  });

  it("detects a composition-dominant text", () => {
    const result = analyzeRetrievalComposition(CREATIVE_TEXT);

    expect(result.compositionScore).toBeGreaterThan(result.retrievalScore);
    expect(result.ratio).toBeLessThan(0.5);
    expect(result.comment).toContain("composition");
    expect(result.signals.find(s => s.label === "Marqueurs créatifs")!.value).toBeGreaterThan(0);
  });

  it("scores both dimensions within 0-100", () => {
    for (const text of [FACTUAL_TEXT, CREATIVE_TEXT]) {
      const result = analyzeRetrievalComposition(text);
      expect(result.retrievalScore).toBeGreaterThanOrEqual(0);
      expect(result.retrievalScore).toBeLessThanOrEqual(100);
      expect(result.compositionScore).toBeGreaterThanOrEqual(0);
      expect(result.compositionScore).toBeLessThanOrEqual(100);
      expect(result.ratio).toBeGreaterThanOrEqual(0);
      expect(result.ratio).toBeLessThanOrEqual(1);
    }
  });

  it("clamps retrieval score at 100 for marker-saturated text", () => {
    // Dix repetitions du meme paragraphe factuel : les comptes bruts de marqueurs
    // depassent largement 100 une fois ponderes, le score doit rester borne.
    const saturated = Array(40).fill(FACTUAL_TEXT).join(" ");
    const result = analyzeRetrievalComposition(saturated);

    expect(result.signals[0].value).toBeGreaterThan(100);
    expect(result.retrievalScore).toBe(100);
    expect(result.retrievalScore).toBeLessThanOrEqual(100);
    expect(result.compositionScore).toBeLessThanOrEqual(100);
    expect(result.ratio).toBeGreaterThanOrEqual(0);
    expect(result.ratio).toBeLessThanOrEqual(1);
  });
});

describe("modRetrievalComposition", () => {
  it("wraps the analysis as an observation module", () => {
    const text = FACTUAL_TEXT;
    const result = modRetrievalComposition.execute(text, {
      sentences: text.split(/[.!?]+/).filter(Boolean),
      words: text.split(/\s+/),
      sentenceLengths: [],
      wordFreq: new Map(),
      uniqueWords: new Set(),
      textLength: text.length,
    });

    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
    expect(result.data?.comment).toBeDefined();
    expect(result.data?.retrievalScore).toBeDefined();
    expect(result.data?.ratio).toBeDefined();
  });
});
