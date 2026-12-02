import { describe, it, expect } from "vitest";
import { detectLanguage, isArabicText, quickDetect } from "../languageDetect";

describe("detectLanguage", () => {
  it("defaults to English for text without words", () => {
    expect(detectLanguage("123 !!!")).toEqual({
      language: "en",
      confidence: 0,
      frScore: 0,
      enScore: 0,
      arScore: 0,
    });
  });

  it("detects French", () => {
    const result = detectLanguage("Le chat est dans la maison et il ne dort pas.");

    expect(result.language).toBe("fr");
    expect(result.frScore).toBeGreaterThan(0);
  });

  it("detects English", () => {
    const result = detectLanguage("The cat is in the house and it does not sleep.");

    expect(result.language).toBe("en");
    expect(result.enScore).toBeGreaterThan(0);
  });

  it("detects mixed French and English", () => {
    expect(detectLanguage("le chat is here and the dog est la").language).toBe("mixed");
  });

  it("detects dominant Arabic", () => {
    const result = detectLanguage("هذا نص عربي. في هذا النص من المهم أن نكتب على هذا الأساس.");

    expect(result.language).toBe("ar");
    expect(result.arScore).toBeGreaterThan(0);
  });

  it("weights Arabic function words by script proportion", () => {
    const result = detectLanguage("هذا نص عربي مع كلمات أخرى من اللغة");

    expect(result.arScore).toBeGreaterThan(0);
    expect(result.arScore).toBeLessThanOrEqual(1);
  });
});

describe("quickDetect", () => {
  it("maps mixed to French", () => {
    expect(quickDetect("le chat is here and the dog est la")).toBe("fr");
  });

  it("keeps Arabic", () => {
    expect(quickDetect("هذا نص عربي. في هذا النص من المهم أن نكتب.")).toBe("ar");
  });
});

describe("isArabicText", () => {
  it("is false for empty text", () => {
    expect(isArabicText("   ")).toBe(false);
  });

  it("is true when Arabic characters dominate", () => {
    expect(isArabicText("هذا نص عربي طويل")).toBe(true);
  });

  it("is false when Latin characters dominate", () => {
    expect(isArabicText("This is a mostly latin sentence.")).toBe(false);
  });
});
