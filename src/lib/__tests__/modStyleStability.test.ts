import { describe, it, expect } from "vitest";
import { modStyleStability } from "../modStyleStability";
import type { AnalysisContext } from "../analysisRegistry";

const ctx: AnalysisContext = {
  sentences: [],
  words: [],
  sentenceLengths: [],
  wordFreq: new Map(),
  uniqueWords: new Set(),
  textLength: 0,
};

describe("modStyleStability", () => {
  it("returns score 100 with chunkCount < 2", () => {
    const res = modStyleStability.execute("Une seule phrase courte.", ctx);
    expect(res.score).toBe(100);
    expect(res.data?.chunkCount).toBeLessThan(2);
    expect(res.data?.avgCV).toBe(0);
  });

  it("returns score 100 for empty text", () => {
    const res = modStyleStability.execute("", ctx);
    expect(res.score).toBe(100);
    expect(res.data?.chunkCount).toBe(0);
  });

  it("handles multi-paragraph text (>=2 chunks)", () => {
    const text = "Premier paragraphe avec plusieurs phrases. Il est assez long pour former un chunk.\n\nDeuxieme paragraphe avec d'autres phrases. Il est aussi assez long pour former un second chunk.";
    const res = modStyleStability.execute(text, ctx);
    expect(res.data?.chunkCount).toBeGreaterThanOrEqual(2);
    expect(typeof res.score).toBe("number");
    expect(res.score).toBeGreaterThanOrEqual(0);
    expect(res.score).toBeLessThanOrEqual(100);
  });

  it("splits long paragraphs into chunks", () => {
    const longPara = Array(250).fill("mot").join(" ") + ".";
    const text = longPara + "\n\n" + "Autre paragraphe court.";
    const res = modStyleStability.execute(text, ctx);
    expect(res.data?.chunkCount).toBeGreaterThanOrEqual(2);
  });

  it("returns data fields for multi-chunk", () => {
    const text = "Paragraphe un avec des mots et des phrases variees pour former un chunk suffisant.\n\nParagraphe deux avec d'autres mots et phrases pour former un second chunk suffisant.";
    const res = modStyleStability.execute(text, ctx);
    if ((res.data?.chunkCount as number) >= 2) {
      expect(res.data?.sentenceLengthCV).toBeDefined();
      expect(res.data?.vocabularyCV).toBeDefined();
      expect(res.data?.wordLengthCV).toBeDefined();
      expect(res.data?.avgCV).toBeDefined();
    }
  });

  it("score is stable (high) for identical chunks", () => {
    const chunk = "Le style est coherent et stable ici avec des phrases regulieres.";
    const text = chunk + "\n\n" + chunk;
    const res = modStyleStability.execute(text, ctx);
    expect(res.score).toBeGreaterThanOrEqual(90);
  });
});
