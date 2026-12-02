import { describe, it, expect } from "vitest";
import { styleModule } from "../modStyle";
import type { AnalysisContext } from "../analysisRegistry";

function buildCtx(text: string): AnalysisContext {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0);
  const wordFreq = new Map<string, number>();
  for (const w of words) wordFreq.set(w, (wordFreq.get(w) || 0) + 1);
  return {
    sentences,
    words,
    sentenceLengths: sentences.map((s) => s.trim().split(/\s+/).filter(Boolean).length),
    wordFreq,
    uniqueWords: new Set(words),
    textLength: text.length,
  };
}

describe("modStyle", () => {
  it("returns score 0 and empty fingerprint when text is empty", () => {
    const text = "";
    const ctx = buildCtx(text);
    const res = styleModule.execute(text, ctx);
    expect(res.score).toBe(0);
    const fp = JSON.parse(res.data?.fingerprint as string);
    expect(fp.sentenceLength).toBe(0);
    expect(fp.vocabularyDensity).toBe(0);
  });

  it("returns score 0 when no sentences", () => {
    const text = "mot ".repeat(20).trim();
    const ctx = buildCtx(text);
    // force sentences empty
    const ctx2 = { ...ctx, sentences: [] };
    const res = styleModule.execute(text, ctx2);
    expect(res.score).toBe(0);
  });

  it("computes fingerprint for normal French text", () => {
    const text = "Il est important de noter que cette approche permet de maximiser les résultats. De plus, les données montrent une amélioration significative. En conclusion, cette méthode est efficace.";
    const ctx = buildCtx(text);
    const res = styleModule.execute(text, ctx);
    expect(typeof res.score).toBe("number");
    expect(res.score).toBeGreaterThanOrEqual(0);
    expect(res.score).toBeLessThanOrEqual(100);
    const fp = JSON.parse(res.data?.fingerprint as string);
    expect(fp).toHaveProperty("sentenceLength");
    expect(fp).toHaveProperty("vocabularyDensity");
    expect(fp).toHaveProperty("connectorRate");
    expect(fp).toHaveProperty("repetitionRate");
    expect(fp).toHaveProperty("complexity");
    expect(fp).toHaveProperty("personalMarkers");
    expect(res.data).toHaveProperty("transCount");
    expect(res.data).toHaveProperty("functionWordCount");
  });

  it("counts connectors (transCount > 0)", () => {
    const text = "De plus, cette approche est efficace. En effet, les résultats sont bons. Cependant, il reste du travail.";
    const ctx = buildCtx(text);
    const res = styleModule.execute(text, ctx);
    expect((res.data?.transCount as number)).toBeGreaterThan(0);
  });

  it("personalMarkers > 0 when personal pronouns present", () => {
    const text = "Je pense que nous devons agir. Mon avis est que notre approche est bonne. Mes collègues et moi sommes d'accord.";
    const ctx = buildCtx(text);
    const res = styleModule.execute(text, ctx);
    const fp = JSON.parse(res.data?.fingerprint as string);
    expect(fp.personalMarkers).toBeGreaterThan(0);
  });

  it("handles Arabic text (ar branch)", () => {
    const text = "هذا نص عربي طويل بما فيه الكفاية لتجاوز الحد الأدنى من الكلمات. " + "كلمة ".repeat(20);
    const ctx = buildCtx(text);
    const res = styleModule.execute(text, ctx);
    expect(typeof res.score).toBe("number");
    expect(res.data).toHaveProperty("functionWordCount");
    const fp = JSON.parse(res.data?.fingerprint as string);
    expect(fp).toHaveProperty("sentenceLength");
  });

  it("score increases with LLM-like style (connectors, long sentences)", () => {
    const text = "Il est important de noter que cette approche permet de maximiser les résultats de manière significative. De plus, les données montrent une amélioration. En conclusion, cette méthode est efficace et recommandée.";
    const ctx = buildCtx(text);
    const res = styleModule.execute(text, ctx);
    expect(res.score).toBeGreaterThan(0);
  });

  it("clamps score to [0,100]", () => {
    const text = "Un texte simple avec quelques mots et une phrase.";
    const ctx = buildCtx(text);
    const res = styleModule.execute(text, ctx);
    expect(res.score).toBeGreaterThanOrEqual(0);
    expect(res.score).toBeLessThanOrEqual(100);
  });
});
