/**
 * Contrat de défauts neutres du score SUCKS.
 *
 * Les dimensions du LIC sont optionnelles : seuil, bonus, pénalité et drapeau
 * peuvent manquer. `computeSucksScore` doit alors rester borné et neutre au
 * lieu de propager un `undefined` dans l'arithmétique.
 */
import { describe, it, expect } from "vitest";
import { computeSucksScore, type SucksInputs } from "../textAnalysis";
import { knowledge } from "../knowledge/registry";

type SucksConfig = NonNullable<Parameters<typeof computeSucksScore>[1]>;

const INPUTS: SucksInputs = {
  depthScore: 0,
  voiceScore: 0,
  transitionScore: 0,
  vocabularyScore: 0,
  perfectionScore: 0,
  digits: 10,
  properNouns: 10,
  avgLength: 40,
  patternHits: {},
};

describe("computeSucksScore", () => {
  it("utilise la configuration du LIC par défaut", () => {
    expect(computeSucksScore(INPUTS)).toBe(computeSucksScore(INPUTS, knowledge.global().sucks));
  });

  it("reste neutre quand seuils et drapeaux manquent", () => {
    const minimal = {
      specific: { weight: 1, field: "depth" },
      unique: { weight: 1, field: "voice" },
      clear: { weight: 1, field: "transition" },
      simple: { weight: 1, field: "vocabulary" },
      sticky: { weight: 1, field: "perfection" },
    } as unknown as SucksConfig;

    // Aucun seuil configuré : les comparaisons sont fausses, donc aucune
    // pénalité et aucun bonus.
    expect(computeSucksScore(INPUTS, minimal)).toBe(100);
  });

  it("traite un bonus ou une pénalité absent comme 0", () => {
    const withoutAmounts = {
      specific: { weight: 1, threshold: 3, field: "depth" },
      unique: { weight: 1, flag: "vague", field: "voice" },
      clear: { weight: 1, flag: "jargon", field: "transition" },
      simple: { weight: 1, avgLengthThreshold: 25, field: "vocabulary" },
      sticky: { weight: 1, flag: "rhétorique", field: "perfection" },
    } as unknown as SucksConfig;

    const score = computeSucksScore(
      { ...INPUTS, patternHits: { vague: true, jargon: true, rhétorique: true } },
      withoutAmounts,
    );
    expect(score).toBe(100);
  });

  it("applique le bonus et la pénalité configurés", () => {
    const configured = {
      specific: { weight: 1, threshold: 3, bonus: 20, field: "depth" },
      unique: { weight: 1, flag: "vague", penalty: 40, field: "voice" },
      clear: { weight: 1, flag: "jargon", penalty: 0, field: "transition" },
      simple: { weight: 1, avgLengthThreshold: 25, penalty: 0, field: "vocabulary" },
      sticky: { weight: 1, flag: "rhétorique", penalty: 0, field: "perfection" },
    } as unknown as SucksConfig;

    // specific = 100 (+20 borné à 100), unique = 60, les trois autres = 100.
    expect(computeSucksScore({ ...INPUTS, patternHits: { vague: true } }, configured)).toBe(92);
  });
});
