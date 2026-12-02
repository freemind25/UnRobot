import { describe, it, expect } from "vitest";
import { voiceModule } from "../modVoice";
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

describe("modVoice", () => {
  it("returns score 0 when no sentences", () => {
    const text = "mot ".repeat(20).trim();
    const ctx = buildCtx(text);
    const ctx2 = { ...ctx, sentences: [] };
    const res = voiceModule.execute(text, ctx2);
    expect(res.score).toBe(0);
  });

  it("detects French generic phrases", () => {
    const text = "Il est important de noter que cette approche est essentielle. En conclusion, il convient de souligner les résultats.";
    const ctx = buildCtx(text);
    const res = voiceModule.execute(text, ctx);
    expect((res.data?.genericCount as number)).toBeGreaterThan(0);
    expect((res.data?.foundCount as number)).toBeGreaterThan(0);
    expect(typeof res.score).toBe("number");
    expect(res.score).toBeGreaterThan(0);
  });

  it("detects English generic phrases", () => {
    const text = "It is important to note that this plays a crucial role. In conclusion, we delve into the details.";
    const ctx = buildCtx(text);
    const res = voiceModule.execute(text, ctx);
    expect((res.data?.genericCount as number)).toBeGreaterThan(0);
    expect((res.data?.foundJson as string)).toContain("delve into");
  });

  it("handles Arabic text (ar branch)", () => {
    const text = "هذا نص عربي طويل بما فيه الكفاية. " + "كلمة ".repeat(20);
    const ctx = buildCtx(text);
    const res = voiceModule.execute(text, ctx);
    expect(typeof res.score).toBe("number");
    expect(res.data).toHaveProperty("genericCount");
    expect(res.data).toHaveProperty("foundJson");
  });

  it("returns foundJson as valid JSON array", () => {
    const text = "Il est important de noter les résultats. Force est de constater que c'est vrai.";
    const ctx = buildCtx(text);
    const res = voiceModule.execute(text, ctx);
    const found = JSON.parse(res.data?.foundJson as string);
    expect(Array.isArray(found)).toBe(true);
  });

  it("score is clamped to [0,100]", () => {
    const text = ("Il est important de noter que. " + "Il convient de. ").repeat(5);
    const ctx = buildCtx(text);
    const res = voiceModule.execute(text, ctx);
    expect(res.score).toBeGreaterThanOrEqual(0);
    expect(res.score).toBeLessThanOrEqual(100);
  });

  it("returns 0 genericCount when no generic phrases", () => {
    const text = "Le chat mange la souris. Le chien aboie fort. Les oiseaux chantent.";
    const ctx = buildCtx(text);
    const res = voiceModule.execute(text, ctx);
    expect(res.data?.genericCount).toBe(0);
    expect(res.data?.foundCount).toBe(0);
    expect(res.score).toBe(0);
  });

  it("data contains genericCount, foundCount, foundJson", () => {
    const text = "Il est essentiel de comprendre. Dans le monde de la recherche.";
    const ctx = buildCtx(text);
    const res = voiceModule.execute(text, ctx);
    expect(res.data).toHaveProperty("genericCount");
    expect(res.data).toHaveProperty("foundCount");
    expect(res.data).toHaveProperty("foundJson");
  });
});
