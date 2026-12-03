/**
 * Tests unitaires pour textDiversification
 *
 * Couvre :
 * 1. diversifyPhrases (FR/EN, casse, occurrences multiples, texte sans pattern)
 * 2. Absence de remplacement en cascade (une passe unique)
 * 3. countAIPatterns (FR, EN, mixte, accents, occurrences multiples)
 * 4. Déterminisme et pureté
 */
import { describe, it, expect } from "vitest";
import {
  diversifyPhrases,
  countAIPatterns,
  FR_AI_PHRASE_ALTERNATIVES,
  EN_AI_PHRASE_ALTERNATIVES,
  ROTATABLE_CONNECTORS,
} from "../textDiversification";

describe("textDiversification", () => {
  /* ═══════════════════════════════════════════════════════════════════
     1. Tables partagées
     ═══════════════════════════════════════════════════════════════════ */

  it("ROTATABLE_CONNECTORS reprend les clés françaises dans l'ordre", () => {
    expect(ROTATABLE_CONNECTORS).toEqual(Object.keys(FR_AI_PHRASE_ALTERNATIVES));
    expect(ROTATABLE_CONNECTORS[0]).toBe("en outre");
    expect(ROTATABLE_CONNECTORS).toHaveLength(12);
  });

  it("chaque phrase a au moins une alternative", () => {
    for (const alternatives of [FR_AI_PHRASE_ALTERNATIVES, EN_AI_PHRASE_ALTERNATIVES]) {
      for (const options of Object.values(alternatives)) {
        expect(options.length).toBeGreaterThan(0);
        for (const option of options) expect(option.length).toBeGreaterThan(0);
      }
    }
  });

  /* ═══════════════════════════════════════════════════════════════════
     2. diversifyPhrases
     ═══════════════════════════════════════════════════════════════════ */

  it("remplace une phrase française et compte un remplacement", () => {
    const r = diversifyPhrases("En outre, ce résultat est important.");
    expect(r.transformedText).toBe("de plus, ce résultat est important.");
    expect(r.replacements).toBe(1);
  });

  it("remplace plusieurs phrases distinctes", () => {
    const r = diversifyPhrases("En outre, il convient de noter que cette méthode est utile.");
    expect(r.transformedText).toBe(
      "de plus, il est utile de souligner que cette méthode est utile.",
    );
    expect(r.replacements).toBe(2);
  });

  it("remplace chaque occurrence d'une même phrase", () => {
    const r = diversifyPhrases("En outre, ceci aide. En outre, cela aide aussi.");
    expect(r.transformedText).toBe("de plus, ceci aide. de plus, cela aide aussi.");
    expect(r.replacements).toBe(2);
  });

  it("est insensible à la casse", () => {
    const r = diversifyPhrases("EN OUTRE, ceci fonctionne.");
    expect(r.transformedText).toBe("de plus, ceci fonctionne.");
    expect(r.replacements).toBe(1);
  });

  it("ne re-traite pas les alternatives insérées (pas de cascade)", () => {
    // "en outre" → "de plus", mais "de plus" est aussi une clé : sans passe
    // unique, le texte reviendrait à "en outre" ou finirait en "qui plus est".
    const r = diversifyPhrases("En outre, ceci est un test.");
    expect(r.transformedText).toBe("de plus, ceci est un test.");
    expect(r.replacements).toBe(1);
    expect(r.transformedText).not.toContain("qui plus est");
  });

  it("retourne le texte inchangé sans pattern", () => {
    const text = "Ce texte est parfaitement neutre et ne contient aucun marqueur.";
    const r = diversifyPhrases(text);
    expect(r.transformedText).toBe(text);
    expect(r.replacements).toBe(0);
  });

  it("ne modifie pas un texte anglais en mode français", () => {
    const text = "Therefore, we conclude that this is correct.";
    const r = diversifyPhrases(text, "fr");
    expect(r.transformedText).toBe(text);
    expect(r.replacements).toBe(0);
  });

  it("remplace les phrases anglaises en mode anglais", () => {
    const r = diversifyPhrases("Therefore, we conclude. However, more work is needed.", "en");
    expect(r.transformedText).toBe("so, we conclude. but, more work is needed.");
    expect(r.replacements).toBe(2);
  });

  it("préserve le reste du texte", () => {
    const r = diversifyPhrases("En outre, ce résultat est important et fiable.");
    expect(r.transformedText).toContain("ce résultat est important et fiable");
  });

  it("est déterministe et sans effet de bord", () => {
    const text = "En outre, il convient de noter que ceci est utile.";
    const r1 = diversifyPhrases(text);
    const r2 = diversifyPhrases(text);
    expect(r1).toEqual(r2);
    expect(text).toBe("En outre, il convient de noter que ceci est utile.");
  });

  /* ═══════════════════════════════════════════════════════════════════
     3. countAIPatterns
     ═══════════════════════════════════════════════════════════════════ */

  it("retourne zéro pour un texte vide", () => {
    expect(countAIPatterns("")).toEqual({ patternCount: 0, patternDetails: {} });
  });

  it("retourne zéro sans pattern", () => {
    expect(countAIPatterns("Un texte neutre sans marqueur.")).toEqual({
      patternCount: 0,
      patternDetails: {},
    });
  });

  it("compte les patterns français avec leur détail", () => {
    const r = countAIPatterns(
      "En outre, il convient de noter que cette approche permet des gains.",
    );
    expect(r.patternCount).toBe(3);
    expect(r.patternDetails).toEqual({
      en_outre: 1,
      il_convient_de_noter: 1,
      cette_approche_permet: 1,
    });
  });

  it("compte les patterns anglais avec leur détail", () => {
    const r = countAIPatterns("Therefore, furthermore, however, in conclusion.");
    expect(r.patternCount).toBe(4);
    expect(r.patternDetails).toEqual({
      in_conclusion: 1,
      therefore: 1,
      furthermore: 1,
      however: 1,
    });
  });

  it("additionne les occurrences multiples d'un même pattern", () => {
    const r = countAIPatterns("En outre, cela aide. En outre, cela marche aussi.");
    expect(r.patternCount).toBe(2);
    expect(r.patternDetails).toEqual({ en_outre: 2 });
  });

  it("gère les patterns accentués", () => {
    const r = countAIPatterns("Néanmoins, par conséquent, c'est vrai.");
    expect(r.patternCount).toBe(2);
    expect(r.patternDetails).toEqual({ par_conséquent: 1, néanmoins: 1 });
  });

  it("compte les patterns mixtes français/anglais", () => {
    const r = countAIPatterns("En outre, therefore, however.");
    expect(r.patternCount).toBe(3);
    expect(r.patternDetails).toEqual({ en_outre: 1, therefore: 1, however: 1 });
  });

  it("est déterministe", () => {
    const text = "En outre, therefore, however.";
    expect(countAIPatterns(text)).toEqual(countAIPatterns(text));
  });
});
