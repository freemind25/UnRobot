/**
 * Couverture ciblée de extractFeatures :
 *   1. entrées dégénérées (chaîne vide, ponctuation seule) → gardes sc/wc = 0
 *   2. bloc paragraphes (≥ 3 paragraphes) → coefficient de variation
 *   3. module arabe (connecteurs, énumérations, personnalisation, paraphrase)
 *   4. phrase trop courte dans l'overlap de bigrammes
 */

import { describe, it, expect } from "vitest";
import { extractFeatures, FEATURE_DIM } from "../featureExtractor";

/** Scores heuristiques au format attendu (0-100, 7 valeurs). */
const SCORES = [55, 40, 62, 48, 51, 44, 58];

function flatOf(text: string, scores: number[] = SCORES): number[] {
  return Array.from(extractFeatures(text, scores).flat);
}

function expectBoundedVector(values: number[]) {
  expect(values).toHaveLength(FEATURE_DIM);
  for (const v of values) {
    expect(Number.isFinite(v)).toBe(true);
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThanOrEqual(1);
  }
}

describe("extractFeatures — entrées dégénérées", () => {
  // "": aucune phrase, aucun mot → toutes les gardes `sc > 0`/`wc > 0` tombent
  // du côté faux, et `text.match(WORD_RE) || []` prend son repli.
  it.each([
    ["chaîne vide", ""],
    ["espaces seulement", "   \n\t  "],
    ["ponctuation seule", "… !!! ??? «» ---"],
    ["chiffres collés", "1234567890"],
  ])("reste borné et fini pour %s", (_label, text) => {
    expectBoundedVector(flatOf(text, []));
  });

  it("convertit les heuristiques fournies en fractions", () => {
    const features = extractFeatures("", [100, 50]);
    // Pas de remplissage : seules les valeurs fournies sont reprises
    expect(Array.from(features.heuristicScores)).toEqual([1, 0.5]);
    expect(Array.from(features.flat.slice(0, 2))).toEqual([1, 0.5]);
    expect(features.flat[2]).toBe(0);
  });

  it("ne lit que les 7 premières heuristiques", () => {
    const features = extractFeatures("Un texte.", [10, 20, 30, 40, 50, 60, 70, 80, 90]);
    expect(features.heuristicScores).toHaveLength(7);
    expect(features.heuristicScores[6]).toBeCloseTo(0.7, 10);
  });
});

describe("extractFeatures — structure en paragraphes", () => {
  const short = "Le premier paragraphe est court.";
  const long =
    "Le second paragraphe contient nettement plus de mots que le premier afin de faire varier sa longueur de manière visible.";
  const medium = "Celui ci reste de taille moyenne pour la mesure.";
  const avg = (p: string) => p.trim().split(/\s+/).length;

  it("calcule un coefficient de variation dès 3 paragraphes", () => {
    const three = [short, long, medium].join("\n\n");
    const features = extractFeatures(three, SCORES);

    // structureFeatures[0] = norm(paraCV, 0, 0.6)
    expect(features.structureFeatures[0]).toBeGreaterThan(0);
    // Vérification indépendante du CV attendu
    const lens = [short, long, medium].map(avg);
    const mean = lens.reduce((a, b) => a + b, 0) / lens.length;
    const variance = lens.reduce((a, b) => a + (b - mean) ** 2, 0) / lens.length;
    const cv = Math.sqrt(variance) / mean;
    expect(features.structureFeatures[0]).toBeCloseTo(Math.min(1, cv / 0.6), 10);
  });

  it("laisse le coefficient à zéro sous 3 paragraphes", () => {
    const two = [short, long].join("\n\n");
    expect(extractFeatures(two, SCORES).structureFeatures[0]).toBe(0);
  });

  it("ignore les paragraphes vides", () => {
    const padded = ["", short, "   ", long, medium, ""].join("\n\n");
    expect(extractFeatures(padded, SCORES).structureFeatures[0]).toBeGreaterThan(0);
  });
});

describe("extractFeatures — module arabe", () => {
  it("détecte connecteurs, énumérations, unités et reformulations", () => {
    const text = [
      "في الواقع يسهم تطوير التعليم في تحسين المجتمع",
      "أولاً نحن نحتاج إلى 20% من الميزانية",
      "بعبارة أخرى يسهم في رفع الوعي",
    ].join(". ");

    const features = extractFeatures(text, SCORES);

    // AR_CONNECTOR_START (« في الواقع » en tête de phrase)
    expect(features.structureFeatures[1]).toBeGreaterThan(0);
    // AR_ENUMERATION (« أولاً »)
    expect(features.structureFeatures[2]).toBeGreaterThan(0);
    // AR_NOMINALIZATIONS + AR_WEAK_VERBS + AR_REFORMULATIONS
    expect(features.paraphraseFeatures[1]).toBeGreaterThan(0);
    // AR_UNIT_RE (« 20% »)
    expect(features.personalFeatures[2]).toBeGreaterThan(0);
    expectBoundedVector(Array.from(features.flat));
  });

  it("reste borné sur un texte arabe sans marqueur", () => {
    const text = "نحن نتحدث عن التعليم بشكل عام في هذا السياق";
    const features = extractFeatures(text, SCORES);

    // Aucun marqueur → les replis `match(...) || []` sont pris
    expect(features.structureFeatures[1]).toBe(0);
    expect(features.structureFeatures[2]).toBe(0);
    expect(features.paraphraseFeatures[1]).toBe(0);
    expectBoundedVector(Array.from(features.flat));
  });
});

describe("extractFeatures — répétition sémantique", () => {
  it("ignore les phrases de moins de trois mots", () => {
    // « Oui » et « Non » encadrent des phrases longues : la boucle fait
    // `continue` sans calculer de bigrammes.
    const text = [
      "Oui",
      "Ce second paragraphe contient bien plus de cinq mots ici",
      "Non",
      "Le dernier paragraphe contient aussi plus de cinq mots",
    ].join(". ");

    const features = extractFeatures(text, SCORES);
    expect(features.semanticFeatures[0]).toBe(0);
    expect(features.semanticFeatures[1]).toBe(0);
    expectBoundedVector(Array.from(features.flat));
  });

  it("gère une phrase sans aucun mot", () => {
    const text =
      "Ceci est une longue phrase de test pour l'overlap. «» . Une autre phrase complète pour la suite.";
    expectBoundedVector(flatOf(text));
  });

  it("compte les paires de phrases redondantes", () => {
    const sentence = "le chat dort sur le tapis du salon ce soir";
    const text = `${sentence}. ${sentence}. ${sentence}.`;
    // Jaccard des bigrammes = 1 > 0,4 sur chaque paire
    expect(extractFeatures(text, SCORES).semanticFeatures[1]).toBeGreaterThan(0);
  });
});
