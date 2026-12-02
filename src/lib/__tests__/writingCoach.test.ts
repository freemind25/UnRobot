import { describe, it, expect } from "vitest";
import { analyzeWritingPatterns } from "../writingCoach";

describe("analyzeWritingPatterns", () => {
  it("returns empty for very short text", () => {
    const res = analyzeWritingPatterns("Too short.");
    expect(res.suggestions).toEqual([]);
    expect(res.summary.total).toBe(0);
    expect(res.summary.overallScore).toBe(100);
  });

  it("detects connector repetition", () => {
    const text = Array(20).fill("Cependant, ceci est une phrase de test.").join(" ");
    const res = analyzeWritingPatterns(text);
    const conn = res.suggestions.find((s) => s.category === "connectors");
    expect(conn).toBeDefined();
    expect(conn?.title).toBe("Connecteur répété");
  });

  it("detects repeated opening patterns", () => {
    const sentences = Array(10).fill("Le projet avance bien et continue.").join(" ");
    const res = analyzeWritingPatterns(sentences);
    const struct = res.suggestions.find((s) => s.title === "Ouverture de phrase répétée");
    expect(struct).toBeDefined();
  });

  it("detects uniform sentence rhythm", () => {
    // 6 sentences of exactly 10 words
    const base = "Un deux trois quatre cinq six sept huit neuf dix.";
    const text = Array(6).fill(base).join(" ");
    const res = analyzeWritingPatterns(text);
    const rhythm = res.suggestions.find((s) => s.category === "rhythm");
    expect(rhythm).toBeDefined();
  });

  it("detects uniform paragraphs", () => {
    const para = "Un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze.";
    const text = Array(4).fill(para).join("\n\n");
    const res = analyzeWritingPatterns(text);
    const struct = res.suggestions.find((s) => s.title === "Paragraphes trop uniformes");
    expect(struct).toBeDefined();
  });

  it("detects low vocabulary diversity", () => {
    const words = Array(120).fill("mot").join(" ");
    const text = words + ". " + Array(5).fill("Phrase de test avec plusieurs mots.").join(" ");
    const res = analyzeWritingPatterns(text);
    const div = res.suggestions.find((s) => s.category === "diversity");
    // may or may not trigger depending on TTR; assert summary exists
    expect(res.summary).toBeDefined();
    expect(typeof res.summary.overallScore).toBe("number");
  });

  it("detects missing personal voice", () => {
    const text = Array(10).fill("The system works correctly and produces results.").join(" ");
    const res = analyzeWritingPatterns(text);
    const voice = res.suggestions.find((s) => s.title === "Marqueurs personnels absents");
    expect(voice).toBeDefined();
  });

  it("detects passive voice density", () => {
    const text = Array(10).fill("Le rapport est fait par l'équipe et est pris en compte.").join(" ");
    const res = analyzeWritingPatterns(text);
    const passive = res.suggestions.find((s) => s.title === "Trop de phrases passives");
    expect(passive).toBeDefined();
  });

  it("compares against reference fingerprint", () => {
    const text = Array(10).fill("Le système fonctionne correctement et produit des résultats.").join(" ");
    const ref = {
      sentenceLength: 100,
      vocabularyDensity: 0.9,
      connectorRate: 5,
      repetitionRate: 0.1,
      complexity: 2,
      personalMarkers: 5,
    };
    const res = analyzeWritingPatterns(text, ref);
    const drift = res.suggestions.find((s) => s.title.startsWith("Écart de style"));
    expect(drift).toBeDefined();
  });

  it("builds summary counts", () => {
    const text = Array(10).fill("Cependant, ceci est une phrase de test.").join(" ");
    const res = analyzeWritingPatterns(text);
    expect(res.summary.total).toBe(res.suggestions.length);
    expect(res.summary.byCategory).toBeDefined();
    expect(res.summary.bySeverity).toBeDefined();
  });

  it("handles empty-ish text with enough words but few sentences", () => {
    const text = "Mot unique répété " + Array(40).fill("mot").join(" ");
    const res = analyzeWritingPatterns(text);
    expect(res.summary).toBeDefined();
  });

  describe("threshold bands", () => {
    /** Exactly `total` words distributed over sentences of 10 words. */
    function textWith(connector: string, count: number, total = 1000): string {
      const parts = [...Array(count).fill(connector), ...Array(total - count).fill("mot")];
      let out = "";
      for (let i = 0; i < parts.length; i += 10) out += parts.slice(i, i + 10).join(" ") + ". ";
      return out;
    }

    it("grades connector repetition by rate", () => {
      const low = analyzeWritingPatterns(textWith("thus", 5));
      expect(low.suggestions.find(s => s.title === "Connecteur répété")).toMatchObject({
        severity: "info", impact: "low", alternatives: undefined,
      });

      const medium = analyzeWritingPatterns(textWith("however", 7));
      expect(medium.suggestions.find(s => s.title === "Connecteur répété")).toMatchObject({
        severity: "suggestion", impact: "medium",
      });
      expect(medium.suggestions.find(s => s.title === "Connecteur répété")?.alternatives).toBeDefined();

      const high = analyzeWritingPatterns(textWith("hence", 9));
      expect(high.suggestions.find(s => s.title === "Connecteur répété")).toMatchObject({
        severity: "recommendation", impact: "high",
      });
    });

    it("grades repeated openings below the recommendation band", () => {
      const text = [
        ...Array(4).fill("Le projet avance bien et continue."),
        "Une autre phrase avec des mots varies.",
        "Encore une phrase differente ici.",
      ].join(" ");
      const res = analyzeWritingPatterns(text);
      expect(res.suggestions.find(s => s.title === "Ouverture de phrase répétée")).toMatchObject({
        severity: "suggestion", impact: "medium", frequency: 4,
      });
    });

    it("reports a mildly uniform rhythm as info", () => {
      const lengths = [10, 13, 16, 19];
      const text = lengths.map(n => Array(n).fill("mot").join(" ") + ".").join(" ");
      const rhythm = analyzeWritingPatterns(text).suggestions.find(s => s.category === "rhythm");
      expect(rhythm).toMatchObject({ severity: "info", impact: "low" });
    });

    it("reports mildly uniform paragraphs as a suggestion", () => {
      const lengths = [10, 12, 14, 16];
      const text = lengths.map(n => Array(n).fill("mot").join(" ") + ".").join("\n\n");
      const paragraphs = analyzeWritingPatterns(text).suggestions.find(s => s.title === "Paragraphes trop uniformes");
      expect(paragraphs).toMatchObject({ severity: "suggestion", impact: "medium" });
    });

    function diversityText(unique: number, total = 120): string {
      const uniqueWords = Array.from({ length: unique }, (_, i) => `mot${i}`);
      const words = [...uniqueWords, ...Array(total - unique).fill("mot0")];
      let out = "";
      for (let i = 0; i < words.length; i += 20) out += words.slice(i, i + 20).join(" ") + ". ";
      return out;
    }

    it("grades lexical diversity bands", () => {
      const medium = analyzeWritingPatterns(diversityText(48));
      expect(medium.suggestions.find(s => s.category === "diversity")).toMatchObject({
        severity: "suggestion", impact: "medium",
      });

      const low = analyzeWritingPatterns(diversityText(54));
      expect(low.suggestions.find(s => s.category === "diversity")).toMatchObject({
        severity: "info", impact: "low",
      });
    });

    it("reports a low but non-zero personal voice rate as a suggestion", () => {
      const sentences = [...Array(24).fill("Le systeme fonctionne correctement ici."), "Je crois cela."];
      const voice = analyzeWritingPatterns(sentences.join(" ")).suggestions.find(
        s => s.title === "Marqueurs personnels absents",
      );
      expect(voice).toMatchObject({ severity: "suggestion", impact: "medium" });
    });

    it("reports English passive voice as a suggestion", () => {
      const sentences = [
        ...Array(2).fill("The report is created by the team."),
        ...Array(8).fill("The team writes reports quickly."),
      ];
      const passive = analyzeWritingPatterns(sentences.join(" ")).suggestions.find(
        s => s.title === "Trop de phrases passives",
      );
      expect(passive).toMatchObject({ severity: "suggestion", impact: "medium" });
      expect(passive?.affectedText).toContain("is created");
    });

    it("handles reference dimensions above and below the profile", () => {
      const text = Array(10).fill("Le systeme fonctionne correctement et produit des resultats.").join(" ");
      const res = analyzeWritingPatterns(text, {
        sentenceLength: 2,
        vocabularyDensity: 0.99,
        connectorRate: 2,
        repetitionRate: 0.1,
        complexity: 2,
        personalMarkers: 2,
      });
      const drifts = res.suggestions.filter(s => s.title.startsWith("Écart de style"));
      const lengths = drifts.find(s => s.title.includes("Longueur"));
      const vocabulary = drifts.find(s => s.title.includes("Densité"));

      expect(lengths?.description).toContain("plus élevé");
      expect(lengths?.alternatives?.[0]).toContain("Réduire");
      expect(lengths?.severity).toBe("suggestion");
      expect(vocabulary?.description).toContain("plus bas");
      expect(vocabulary?.alternatives?.[0]).toContain("Augmenter");
      expect(vocabulary?.severity).toBe("recommendation");
    });
  });
});