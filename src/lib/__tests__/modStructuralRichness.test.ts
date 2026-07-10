/**
 * Tests unitaires pour modStructuralRichness
 *
 * Couvre les 6 signaux d'analyse structurelle :
 * heading depth, paragraph CV, listes, tableaux, formules, ratio structurel.
 */
import { describe, it, expect } from "vitest";
import { structuralRichnessModule } from "../modStructuralRichness";
import type { AnalysisContext } from "../AnalysisRegistry";
import { splitSentences } from "../utils";

function buildCtx(text: string): AnalysisContext {
  const sentences = splitSentences(text);
  const words = text.toLowerCase().match(/\b[\wàâäéèêëîïôöùûüç]+\b/gi) || [];
  const sentenceLengths = sentences.map((s) => s.trim().split(/\s+/).filter(Boolean).length);
  const wordFreq = new Map<string, number>();
  for (const w of words) wordFreq.set(w, (wordFreq.get(w) || 0) + 1);
  return { sentences, words, sentenceLengths, wordFreq, uniqueWords: new Set(words), textLength: text.length };
}

describe("modStructuralRichness", () => {
  /* ── Guard clause ── */

  it("retourne score 0 pour texte court (< 30 mots)", () => {
    const text = "Un texte très court.";
    const ctx = buildCtx(text);
    const r = structuralRichnessModule.execute(text, ctx);
    expect(r.score).toBe(0);
  });

  /* ── Texte plat sans structure (signal IA fort) ── */

  it("score élevé pour texte sans aucune structure (paragraphes uniquement)", () => {
    const text = Array(8).fill(
      "L'intelligence artificielle représente un changement de paradigme fondamental dans le domaine technologique contemporain. Cette transformation touche de nombreux secteurs d'activité importants et modifie en profondeur les pratiques professionnelles."
    ).join("\n\n");
    const ctx = buildCtx(text);
    const r = structuralRichnessModule.execute(text, ctx);
    // Texte plat avec paragraphes uniformes → score IA élevé
    expect(r.score).toBeGreaterThan(40);
    expect(r.data?.listItems).toBe(0);
    expect(r.data?.tableCount).toBe(0);
    expect(r.data?.formulaCount).toBe(0);
  });

  /* ── Texte riche en structure (signal humain) ── */

  it("score bas pour texte avec titres, listes et tableaux", () => {
    const text = `# Introduction

Ceci est une section d'introduction avec du contenu suffisamment long pour être analysé.

## Méthodologie

La méthodologie utilisée dans cette étude repose sur plusieurs approches complémentaires qui permettent d'analyser les données de manière rigoureuse et fiable.

- Première approche : analyse quantitative des données collectées
- Deuxième approche : comparaison avec les résultats précédents
- Troisième approche : validation croisée des hypothèses

### Résultats préliminaires

Les résultats obtenus confirment les hypothèses initiales de manière significative.

| Métrique | Valeur | Seuil |
|----------|--------|-------|
| Précision | 0.95 | 0.90 |
| Rappel | 0.88 | 0.85 |

## Discussion

La discussion porte sur l'interprétation des résultats et leurs implications pour le domaine de recherche considéré dans cette étude approfondie.`;
    const ctx = buildCtx(text);
    const r = structuralRichnessModule.execute(text, ctx);
    expect(r.score).toBeLessThan(40);
    expect(r.data?.headingDepth).toBeGreaterThanOrEqual(2);
    expect(r.data?.listItems).toBeGreaterThan(0);
    expect(r.data?.tableCount).toBe(1);
  });

  /* ── Heading depth ── */

  it("détecte la profondeur de hiérarchie des titres", () => {
    const text = `# Niveau 1

Paragraphe de contenu pour le test avec suffisamment de mots pour être significatif.

## Niveau 2

Autre paragraphe de contenu pour le test avec suffisamment de mots.

### Niveau 3

Encore un paragraphe de contenu pour le test avec assez de mots.

#### Niveau 4

Dernier paragraphe de contenu pour le test avec assez de mots pour l'analyse.`;
    const ctx = buildCtx(text);
    const r = structuralRichnessModule.execute(text, ctx);
    expect(r.data?.headingDepth).toBe(4);
    expect(r.data?.headingCount).toBe(4);
  });

  it("heading depth 1 est un signal IA", () => {
    const text = Array(6).fill("# Titre unique\n\nParagraphe de contenu pour le test avec suffisamment de mots pour l'analyse structurelle.").join("\n\n");
    const ctx = buildCtx(text);
    const r = structuralRichnessModule.execute(text, ctx);
    expect(r.data?.headingDepth).toBe(1);
    // Tous les titres au même niveau → signal IA
    expect(r.score).toBeGreaterThan(10);
  });

  /* ── Listes ── */

  it("détecte les listes à puces et numérotées", () => {
    const text = `Introduction avec suffisamment de mots pour passer le seuil d'analyse.

- Premier item de la liste à puces
- Deuxième item de la liste à puces
- Troisième item de la liste à puces
- Quatrième item de la liste à puces

Conclusion avec suffisamment de mots pour l'analyse.

1. Première étape numérotée
2. Deuxième étape numérotée
3. Troisième étape numérotée

Fin du texte avec assez de mots pour le test.`;
    const ctx = buildCtx(text);
    const r = structuralRichnessModule.execute(text, ctx);
    expect(r.data?.listItems).toBe(7);
  });

  /* ── Tableaux ── */

  it("détecte un tableau markdown correct", () => {
    const text = `Introduction avec suffisamment de mots pour passer le seuil d'analyse du module.

| Colonne A | Colonne B | Colonne C |
|-----------|-----------|-----------|
| Valeur 1  | Valeur 2  | Valeur 3  |
| Valeur 4  | Valeur 5  | Valeur 6  |
| Valeur 7  | Valeur 8  | Valeur 9  |

Conclusion avec suffisamment de mots pour l'analyse.`;
    const ctx = buildCtx(text);
    const r = structuralRichnessModule.execute(text, ctx);
    expect(r.data?.tableCount).toBe(1);
  });

  it("ne compte pas un tableau avec trop peu de lignes", () => {
    const text = `Introduction avec suffisamment de mots pour dépasser le seuil minimum de trente mots exigé par le module d'analyse de la richesse structurelle.

| A | B |
|---|---|

Conclusion avec suffisamment de mots pour dépasser le seuil minimum de trente mots également.`;
    const ctx = buildCtx(text);
    const r = structuralRichnessModule.execute(text, ctx);
    // 1 header + 1 separator + 0 data = tableCount 0
    expect(r.data?.tableCount).toBe(0);
  });

  /* ── Formules LaTeX ── */

  it("détecte les formules LaTeX inline et bloc", () => {
    const text = `Introduction avec suffisamment de mots pour l'analyse du module de richesse structurelle.

La formule de la distance euclidienne est $d = \\sqrt{(x_2-x_1)^2 + (y_2-y_1)^2}$.

La distribution normale est définie par :

$$f(x) = \\frac{1}{\\sigma\\sqrt{2\\pi}} e^{-\\frac{1}{2}\\left(\\frac{x-\\mu}{\\sigma}\\right)^2}$$

Conclusion avec suffisamment de mots.`;
    const ctx = buildCtx(text);
    const r = structuralRichnessModule.execute(text, ctx);
    expect(r.data?.formulaCount).toBe(2);
  });

  /* ── Paragraph CV ── */

  it("paragraphs uniformes (low CV) = signal IA", () => {
    // Tous les paragraphes ont exactement la même longueur
    const para = "Mot mot mot mot mot mot mot mot mot mot mot mot mot mot mot mot mot mot mot mot mot mot.";
    const text = Array(8).fill(para).join("\n\n");
    const ctx = buildCtx(text);
    const r = structuralRichnessModule.execute(text, ctx);
    // CV should be 0 or very low → AI signal
    expect(r.data?.paragraphCV).toBeLessThan(0.1);
  });

  /* ── Données retournées ── */

  it("retourne toutes les données attendues", () => {
    const text = `# Titre

Paragraphe un avec du contenu suffisant pour l'analyse du module de richesse structurelle.

## Sous-titre

Paragraphe deux avec du contenu suffisant pour l'analyse approfondie.

- Item liste

Paragraphe trois avec du contenu suffisant pour compléter le test.`;
    const ctx = buildCtx(text);
    const r = structuralRichnessModule.execute(text, ctx);
    expect(r.data).toBeDefined();
    expect(typeof r.data?.headingDepth).toBe("number");
    expect(typeof r.data?.headingCount).toBe("number");
    expect(typeof r.data?.paragraphCount).toBe("number");
    expect(typeof r.data?.paragraphCV).toBe("number");
    expect(typeof r.data?.listItems).toBe("number");
    expect(typeof r.data?.tableCount).toBe("number");
    expect(typeof r.data?.formulaCount).toBe("number");
    expect(typeof r.data?.structuralElementCount).toBe("number");
    expect(typeof r.data?.structuralRatio).toBe("number");
  });

  it("score dans [0, 100]", () => {
    const text = Array(6).fill(
      "L'intelligence artificielle représente un changement fondamental dans le domaine technologique contemporain."
    ).join("\n\n");
    const ctx = buildCtx(text);
    const r = structuralRichnessModule.execute(text, ctx);
    expect(r.score).toBeGreaterThanOrEqual(0);
    expect(r.score).toBeLessThanOrEqual(100);
  });

  /* ── Texte avec formules seulement réduit le signal ── */

  it("les formules réduisent le score IA", () => {
    const plainText = Array(8).fill(
      "L'intelligence artificielle est un domaine de recherche en pleine évolution qui transforme notre compréhension du calcul automatique."
    ).join("\n\n");

    const textWithFormulas = plainText + "\n\n" +
      "$$E = mc^2$$\n\n" +
      "$$F = ma$$\n\n" +
      "$\\nabla \\times \\mathbf{E} = -\\frac{\\partial \\mathbf{B}}{\\partial t}$";

    const ctxPlain = buildCtx(plainText);
    const ctxFormula = buildCtx(textWithFormulas);
    const rPlain = structuralRichnessModule.execute(plainText, ctxPlain);
    const rFormula = structuralRichnessModule.execute(textWithFormulas, ctxFormula);

    // Text avec formules devrait avoir un score plus bas (moins IA-like)
    expect(rFormula.score).toBeLessThanOrEqual(rPlain.score);
  });
});

/* ═══════════════════════════════════════════════════════════════════
   Style Stability — tests complémentaires
   ═══════════════════════════════════════════════════════════════════ */

import { modStyleStability } from "../modStyleStability";

describe("modStyleStability — edge cases", () => {
  it("score 100 pour texte trop court (1 chunk)", () => {
    const text = "Un seul bloc de texte court.";
    const ctx = buildCtx(text);
    const r = modStyleStability.execute(text, ctx);
    expect(r.score).toBe(100);
    expect(r.data?.chunkCount).toBe(1);
  });

  it("score 100 pour texte vide", () => {
    const ctx = buildCtx("");
    const r = modStyleStability.execute("", ctx);
    expect(r.score).toBe(100);
    expect(r.data?.chunkCount).toBe(0);
  });

  it("2 chunks avec styles très différents → score bas", () => {
    // Chunk 1: phrases longues, mots longs
    const chunk1 = "L'intelligence artificielle contemporaine représente fondamentalement une transformation paradigmatique considérable. Les algorithmes d'apprentissage automatique démonstrent des capacités exceptionnellement sophistiquées. ".repeat(5);
    // Chunk 2: phrases courtes, mots courts
    const chunk2 = "IA est top. Ça marche bien. On y va. C'est cool. ".repeat(5);
    const text = chunk1 + "\n\n" + chunk2;
    const ctx = buildCtx(text);
    const r = modStyleStability.execute(text, ctx);
    expect(r.data?.chunkCount).toBeGreaterThanOrEqual(2);
    expect(r.score).toBeLessThan(90);
    expect(r.data?.avgCV).toBeGreaterThan(0);
  });

  it("2 chunks avec style identique → score élevé", () => {
    const chunk = "L'intelligence artificielle représente un changement fondamental dans le domaine technologique. Cette transformation touche de nombreux secteurs d'activité. ";
    const text = (chunk.repeat(5) + "\n\n" + chunk.repeat(5));
    const ctx = buildCtx(text);
    const r = modStyleStability.execute(text, ctx);
    expect(r.data?.chunkCount).toBeGreaterThanOrEqual(2);
    // Style homogène → haute stabilité
    expect(r.score).toBeGreaterThan(80);
  });

  it("les données retournées contiennent les 3 CVs", () => {
    const text = ("L'intelligence artificielle représente un changement fondamental. " +
      "Les algorithmes d'apprentissage automatique sont efficaces. " +
      "Cette transformation touche de nombreux secteurs d'activité importants. ").repeat(10);
    const ctx = buildCtx(text);
    const r = modStyleStability.execute(text, ctx);
    expect(r.data).toBeDefined();
    expect(typeof r.data?.sentenceLengthCV).toBe("number");
    expect(typeof r.data?.vocabularyCV).toBe("number");
    expect(typeof r.data?.wordLengthCV).toBe("number");
  });
});