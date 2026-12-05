import { describe, it, expect } from "vitest";
import { performHumanize } from "../humanizer";

/**
 * Non-régression AUD-LING-001 : le moteur produisait des phrases agrammaticales
 * sur des tournures courantes. Chaque cas ci-dessous correspond à une sortie
 * réellement observée en interface lors de l'audit baseline du 2026-12-05.
 */

const FR = { intensity: "moderate" as const, mode: "naturel" as const, seed: 42 };
const EN = { intensity: "light" as const, mode: "naturel" as const, seed: 42 };

describe("humanizer — non-régression AUD-LING-001", () => {
  it("conserve un verbe principal après « des experts estiment »", () => {
    const r = performHumanize(
      "Des experts estiment que cette approche améliore les résultats.",
      FR,
    );

    expect(r.humanizedText).not.toMatch(/récents\s+que/);
    expect(r.humanizedText).not.toContain("selon des travaux récents");
    expect(r.humanizedText).toMatch(/Des travaux récents indiquent que cette approche/);
  });

  it("applique la même correction aux autres attributions vagues", () => {
    const r = performHumanize("Plusieurs sources que le sujet progresse.", FR);

    expect(r.humanizedText).not.toMatch(/récents\s+que/);
    expect(r.humanizedText).toContain("indiquent");
  });

  it("ne produit jamais « rend meilleur » à partir de « permet d'améliorer »", () => {
    const r = performHumanize("La méthode permet d'améliorer les résultats.", FR);

    expect(r.humanizedText).not.toContain("rend meilleur");
    expect(r.humanizedText).toMatch(/améliore les résultats|fait progresser les résultats/);
  });

  it("ne double pas « about » dans la construction corrélative anglaise", () => {
    const r = performHumanize(
      "AI isn't just about automation - it's about transformation.",
      EN,
    );

    expect(r.humanizedText).not.toMatch(/about\s+about/i);
    expect(r.humanizedText).toContain("is about automation and transformation");
  });

  it("réaccorde l'auxiliaire au pluriel", () => {
    const r = performHumanize(
      "They aren't just about speed - they're about trust.",
      EN,
    );

    expect(r.humanizedText).toContain("are about speed and trust");
  });

  it("ne réintroduit aucun des trois défauts sur un texte complet", () => {
    const r = performHumanize(
      "Des experts estiment que cette méthode permet d'améliorer les résultats. " +
        "AI isn't just about automation - it's about transformation.",
      FR,
    );

    expect(r.humanizedText).not.toMatch(/récents\s+que/);
    expect(r.humanizedText).not.toContain("rend meilleur");
    expect(r.humanizedText).not.toMatch(/about\s+about/i);
  });
});
