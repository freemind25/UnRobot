import { describe, it, expect } from "vitest";
import { passiveVoiceModule } from "../modPassiveVoice";
import type { AnalysisContext } from "../analysisRegistry";

function buildCtx(text: string): AnalysisContext {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0);
  return {
    sentences,
    words,
    sentenceLengths: sentences.map((s) => s.trim().split(/\s+/).filter(Boolean).length),
    wordFreq: new Map(),
    uniqueWords: new Set(words),
    textLength: text.length,
  };
}

describe("modPassiveVoice", () => {
  it("returns score 0 when text has fewer than minWords (15)", () => {
    const text = "Texte court.";
    const ctx = buildCtx(text);
    const res = passiveVoiceModule.execute(text, ctx);
    expect(res.score).toBe(0);
    expect(res.data?.count).toBe(0);
  });

  it("detects French passive construction", () => {
    const text = "Le rapport est rédigé par l'équipe. Les résultats sont analysés avec soin. La conclusion est tirée des données disponibles.";
    const ctx = buildCtx(text);
    const res = passiveVoiceModule.execute(text, ctx);
    expect(res.data?.lang).toBe("fr");
    expect((res.data?.count as number)).toBeGreaterThanOrEqual(1);
    expect(typeof res.score).toBe("number");
  });

  it("detects English passive construction", () => {
    const text = "The report was written by the team. The results were analyzed carefully. The conclusion was drawn from the available data.";
    const ctx = buildCtx(text);
    const res = passiveVoiceModule.execute(text, ctx);
    expect(res.data?.lang).toBe("en");
    expect((res.data?.count as number)).toBeGreaterThanOrEqual(1);
  });

  it("handles Arabic script (ar branch)", () => {
    const text = "هذا نص طويل بما فيه الكفاية لتجاوز الحد الأدنى من الكلمات المطلوبة للتحليل (15 كلمة على الأقل).";
    const ctx = buildCtx(text);
    const res = passiveVoiceModule.execute(text, ctx);
    expect(res.data?.lang).toBe("ar");
    expect(typeof res.score).toBe("number");
    expect(res.data?.density).toBeDefined();
  });

  it("density is 0 when no sentences", () => {
    const text = "mot ".repeat(20).trim();
    const ctx = buildCtx(text);
    const res = passiveVoiceModule.execute(text, ctx);
    // no sentence delimiters -> sentences array empty -> density 0
    expect(res.data?.density).toBe(0);
  });

  it("score is clamped (<=100)", () => {
    const text = "Le rapport est rédigé. ".repeat(10);
    const ctx = buildCtx(text);
    const res = passiveVoiceModule.execute(text, ctx);
    expect(res.score).toBeLessThanOrEqual(100);
    expect(res.score).toBeGreaterThanOrEqual(0);
  });

  it("returns data with count, density, lang", () => {
    const text = "Le document est écrit par l'auteur. Il est relu par le correcteur. La version est validée par l'équipe.";
    const ctx = buildCtx(text);
    const res = passiveVoiceModule.execute(text, ctx);
    expect(res.data).toHaveProperty("count");
    expect(res.data).toHaveProperty("density");
    expect(res.data).toHaveProperty("lang");
  });
});
