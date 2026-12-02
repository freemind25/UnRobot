import { describe, it, expect } from "vitest";
import type { AnalysisContext } from "../AnalysisModule";
import { personalizationModule } from "../modPersonalization";
import { transitionDensityModule } from "../modTransitionDensity";
import { splitSentences } from "../utils";

function buildCtx(text: string): AnalysisContext {
  const sentences = splitSentences(text);
  const words = (text.toLowerCase().match(/\b[\wàâäéèêëîïôöùûüç']+\b/gi) || []).map(w => w.toLowerCase());
  return {
    sentences,
    words,
    sentenceLengths: sentences.map(s => s.split(/\s+/).filter(Boolean).length),
    wordFreq: new Map(),
    uniqueWords: new Set(words),
    textLength: text.length,
  };
}

describe("personalizationModule", () => {
  it("scores zero without sentences", () => {
    expect(personalizationModule.execute("", buildCtx(""))).toEqual({ score: 0 });
  });

  it("scores high when no personal marker is present", () => {
    const text = "le systeme fonctionne correctement. les resultats sont bons.";
    const result = personalizationModule.execute(text, buildCtx(text));

    expect(result.score).toBe(100);
    expect(result.data?.totalHits).toBe(0);
  });

  it("scores lower when personal markers and numbers are present", () => {
    const text =
      "Notre equipe a analyse 42 utilisateurs a Paris. J'ai remarque que 12% des cas echouent. " +
      "Par exemple, selon Martin, le probleme vient du reseau.";
    const result = personalizationModule.execute(text, buildCtx(text));

    expect(result.data?.totalHits).toBeGreaterThan(0);
    expect(result.score).toBeLessThan(100);
  });

  it("uses Arabic markers for Arabic text", () => {
    const text = "على سبيل المثال، هذا مثال واضح. وفقا للدراسة، النتائج جيدة.";
    const result = personalizationModule.execute(text, buildCtx(text));

    expect(result.data?.totalHits).toBeGreaterThan(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });
});

describe("transitionDensityModule", () => {
  it("ignores text without connectors", () => {
    const text = "Le chat dort. Le chien aboie.";
    const result = transitionDensityModule.execute(text, buildCtx(text));

    expect(result.score).toBe(0);
    expect(result.data?.transCount).toBe(0);
    expect(JSON.parse(String(result.data?.transFoundJson))).toEqual([]);
  });

  it("counts weighted French connectors", () => {
    const text = "Cependant le systeme ralentit. De plus, la charge augmente. En outre, tout casse.";
    const result = transitionDensityModule.execute(text, buildCtx(text));

    expect(result.data?.transCount).toBeGreaterThanOrEqual(3);
    expect(result.score).toBeGreaterThan(0);
    expect(JSON.parse(String(result.data?.transFoundJson)).length).toBeGreaterThan(0);
  });

  it("counts Arabic connectors in Arabic text", () => {
    const text = "لكن هذا صحيح. ومع ذلك، النتائج واضحة.";
    const result = transitionDensityModule.execute(text, buildCtx(text));

    expect(result.data?.transCount).toBeGreaterThan(0);
    expect(result.score).toBeGreaterThan(0);
    expect(result.data?.connectorDensity).toBeGreaterThan(0);
  });
});
