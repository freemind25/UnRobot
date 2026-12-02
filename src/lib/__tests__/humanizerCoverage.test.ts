import { describe, it, expect } from "vitest";
import { performHumanize, rewritePass } from "../humanizer";
import { buildProfile } from "../writerProfile";

describe("humanizer coverage: uncovered rule branches", () => {
  it("equilibre rule", () => {
    const r = performHumanize("D'un côté les avantages, de l'autre côté les inconvénients.", { intensity: "moderate", seed: 1 });
    expect(r.humanizedText).toBeTruthy();
  });

  it("parallele rule", () => {
    const r = performHumanize("Il ne s'agit pas seulement de foo — c'est bar.", { intensity: "light", seed: 2 });
    expect(r.humanizedText).toBeTruthy();
  });

  it("multi-fonctionnel rule", () => {
    const r = performHumanize("Un outil multi-fonctionnel pour tous.", { intensity: "light", seed: 3 });
    expect(r.humanizedText).toContain("pluridisciplinaire");
  });

  it("titlecase rule", () => {
    const r = performHumanize("## Foo Bar est un titre.", { intensity: "light", seed: 4 });
    expect(r.humanizedText).toBeTruthy();
  });

  it("en-structure not only...but also", () => {
    const r = performHumanize("It is not only useful but also fast.", { intensity: "moderate", mode: "naturel", seed: 5 });
    expect(r.humanizedText).toBeTruthy();
  });

  it("drive innovation rule", () => {
    const r = performHumanize("This is driving innovation in the field.", { intensity: "moderate", mode: "naturel", seed: 6 });
    expect(r.humanizedText).toBeTruthy();
  });

  it("stark contrast rule", () => {
    const r = performHumanize("There is a stark contrast between them.", { intensity: "light", mode: "naturel", seed: 7 });
    expect(r.humanizedText).not.toContain("stark");
  });

  it("persona-split rule", () => {
    const r = performHumanize("Done. Abcdefghijklmnopqrst, Next word here.", { intensity: "aggressive", mode: "persona", seed: 8 });
    expect(r.humanizedText).toBeTruthy();
  });

  it("contractions rule", () => {
    const r = performHumanize("I do not think this is right.", { intensity: "light", mode: "persona", seed: 9 });
    expect(r.humanizedText).toContain("don't");
  });

  it("persona-fr-casual endings rule", () => {
    const r = performHumanize("c'est un point important.", { intensity: "aggressive", mode: "persona", seed: 10 });
    expect(r.humanizedText).toBeTruthy();
  });

  it("generic phrase rule", () => {
    const r = performHumanize("Cette solution représente une avancée majeure.", { intensity: "moderate", seed: 11 });
    expect(r.humanizedText).toBeTruthy();
  });

  it("personalization rule", () => {
    const r = performHumanize("Cette technologie améliore les entreprises.", { intensity: "moderate", seed: 12 });
    expect(r.humanizedText).toBeTruthy();
  });

  it("recapitalization after paragraph", () => {
    const r = performHumanize("Premier paragraphe.\n\nsecond paragraphe.", { intensity: "light", seed: 13 });
    expect(r.humanizedText).toContain("Second");
  });

  it("profile application", () => {
    const profile = buildProfile("Je pense que c'est bien. De plus, on continue. Je suis content.");
    const r = performHumanize("Il est important de vérifier. De plus, les résultats sont bons.", { intensity: "light", seed: 14, profile });
    expect(r.humanizedText).toBeTruthy();
  });

  it("rewritePass direct moderate", () => {
    const { text, changeLog } = rewritePass("Il est important de noter que cette approche est cruciale.", "moderate", "naturel");
    // rng optional; pass a seeded one via default? rewritePass signature rng default randomSeed
    expect(text).toBeTruthy();
    expect(Array.isArray(changeLog)).toBe(true);
  });
});