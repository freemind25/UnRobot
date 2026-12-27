import { describe, it, expect } from "vitest";
import {
  detectAiText,
  paraphraseText,
  ESSAY_SYNONYMS,
  escHtml,
} from "../essayLab";

describe("essayLab", () => {
  describe("ESSAY_SYNONYMS", () => {
    it("is a non-empty record of string pairs", () => {
      expect(Object.keys(ESSAY_SYNONYMS).length).toBeGreaterThan(0);
      for (const [k, v] of Object.entries(ESSAY_SYNONYMS)) {
        expect(typeof k).toBe("string");
        expect(typeof v).toBe("string");
        expect(k.length).toBeGreaterThan(0);
        expect(v.length).toBeGreaterThan(0);
      }
    });
  });

  describe("escHtml", () => {
    it("escapes & < >", () => {
      expect(escHtml("a & b < c > d")).toBe("a &amp; b &lt; c &gt; d");
    });
    it("leaves plain text unchanged", () => {
      expect(escHtml("bonjour")).toBe("bonjour");
    });
  });

  describe("detectAiText", () => {
    it("returns empty segments for empty text", () => {
      const r = detectAiText("");
      expect(r.segments).toEqual([]);
      expect(r.fraction_human).toBe(0);
      expect(r.fraction_ai_assisted).toBe(0);
      expect(r.fraction_ai).toBe(0);
    });

    it("produces one segment per sentence", () => {
      const text = "Première phrase ici. Deuxième phrase là.";
      const r = detectAiText(text);
      expect(r.segments.length).toBe(2);
    });

    it("fractions sum to 1 for non-empty text", () => {
      const text = "L'intelligence artificielle transforme l'éducation. Les résultats sont importants.";
      const r = detectAiText(text);
      const sum = r.fraction_human + r.fraction_ai_assisted + r.fraction_ai;
      expect(sum).toBeCloseTo(1, 5);
    });

    it("each segment has valid label and score range", () => {
      const text = "En conclusion, cette analyse révèle des arguments convergents. Toutefois, il est important de noter les perspectives.";
      const r = detectAiText(text);
      for (const s of r.segments) {
        expect(["Human", "AI-Assisted", "AI-Generated"]).toContain(s.label);
        expect(s.ai_assistance_score).toBeGreaterThanOrEqual(0);
        expect(s.ai_assistance_score).toBeLessThanOrEqual(1);
        expect(s.humanizer_score).toBeGreaterThanOrEqual(0);
        expect(s.humanizer_score).toBeLessThanOrEqual(1);
        expect(["High", "Medium", "Low"]).toContain(s.confidence);
      }
    });

    it("AI markers increase AI score", () => {
      const aiText = "En conclusion, il est important de noter que cette analyse révèle des arguments convergents.";
      const humanText = "Je pense que c'est bien.";
      const rAi = detectAiText(aiText);
      const rHuman = detectAiText(humanText);
      const avgAi = rAi.segments.reduce((a, s) => a + s.ai_assistance_score, 0) / rAi.segments.length;
      const avgHuman = rHuman.segments.reduce((a, s) => a + s.ai_assistance_score, 0) / Math.max(1, rHuman.segments.length);
      expect(avgAi).toBeGreaterThan(avgHuman);
    });

    it("prediction_short is one of Human/AI/Mixed", () => {
      const r = detectAiText("Texte simple ici.");
      expect(["Human", "AI", "Mixed"]).toContain(r.prediction_short);
    });

    it("headline is a non-empty string", () => {
      const r = detectAiText("Texte simple ici.");
      expect(typeof r.headline).toBe("string");
      expect(r.headline.length).toBeGreaterThan(0);
    });

    it("is_humanized true only when humanizer_score >= 0.5", () => {
      const r = detectAiText("En conclusion, cette évolution constitue une importance.");
      for (const s of r.segments) {
        if (s.is_humanized) {
          expect(s.humanizer_score).toBeGreaterThanOrEqual(0.5);
        } else {
          expect(s.humanizer_score).toBeLessThan(0.5);
        }
      }
    });
  });

  describe("paraphraseText", () => {
    it("returns out and swaps count", () => {
      const r = paraphraseText("transforme l'éducation");
      expect(typeof r.out).toBe("string");
      expect(typeof r.swaps).toBe("number");
    });

    it("counts swaps when synonyms present", () => {
      const r = paraphraseText("chaque étudiant");
      expect(r.swaps).toBeGreaterThan(0);
    });

    it("wraps replacements in mark tags", () => {
      const r = paraphraseText("chaque étudiant");
      expect(r.out).toContain("<mark>");
      expect(r.out).toContain("</mark>");
    });

    it("returns 0 swaps for text without synonyms", () => {
      const r = paraphraseText("bonjour monde");
      expect(r.swaps).toBe(0);
      expect(r.out).not.toContain("<mark>");
    });

    it("escapes html in input", () => {
      const r = paraphraseText("a < b");
      expect(r.out).toContain("&lt;");
    });
  });
});
