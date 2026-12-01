import { describe, it, expect } from "vitest";
import { builtinPredict } from "../builtinModel";
import { extractFeatures } from "../featureExtractor";
import type { TextFeatures } from "../types";

const SCORES = [55, 40, 62, 48, 51, 44, 58];

function features(flat: number[]): TextFeatures {
  const arr = new Float32Array(38);
  arr.set(flat.slice(0, 38));
  return {
    heuristicScores: [],
    syntaxFeatures: [],
    lexicalFeatures: [],
    patternFeatures: [],
    structureFeatures: [],
    semanticFeatures: [],
    personalFeatures: [],
    paraphraseFeatures: [],
    styleFeatures: [],
    flat: arr,
  };
}

/** Jeux d'entrées déterministes, dont des extrêmes, pour balayer les probabilités. */
const INPUTS: TextFeatures[] = [
  features(new Array(38).fill(0)),
  features(new Array(38).fill(1)),
  features(new Array(38).fill(0.5)),
  features(new Array(38).fill(-1)),
  features(Array.from({ length: 38 }, (_, i) => ((i * 37) % 11) / 11)),
  extractFeatures("Ce texte de test contient plusieurs phrases. Voici la seconde.", SCORES),
  extractFeatures(
    "Artificial intelligence plays a crucial role in modern society. Furthermore, it is important to note the impact.",
    SCORES,
  ),
];

describe("builtinPredict", () => {
  it.each(INPUTS.map((f, i) => [i, f] as const))(
    "renvoie une prédiction bornée et déterministe (entrée %i)",
    (_index, input) => {
      const a = builtinPredict(input);
      const b = builtinPredict(input);

      expect(a.aiProbability).toBeGreaterThanOrEqual(0);
      expect(a.aiProbability).toBeLessThanOrEqual(1);
      expect(a.score).toBe(Math.round(a.aiProbability * 100));
      expect(a.score).toBeGreaterThanOrEqual(0);
      expect(a.score).toBeLessThanOrEqual(100);
      expect(a.source).toBe("builtin");
      expect(a.inferenceTimeMs).toBeGreaterThanOrEqual(0);
      expect(Number.isFinite(a.inferenceTimeMs)).toBe(true);
      // Déterministe : mêmes features, même prédiction
      expect(b.aiProbability).toBe(a.aiProbability);
      expect(b.score).toBe(a.score);
    },
  );

  it("calcule la confiance comme l'éloignement de 0,5 (nulle à l'incertitude)", () => {
    for (const input of INPUTS) {
      const prediction = builtinPredict(input);
      const expected = Math.round(2 * Math.abs(prediction.aiProbability - 0.5) * 100) / 100;

      expect(prediction.confidence).toBe(expected);
      expect(prediction.confidence).toBeGreaterThanOrEqual(0);
      expect(prediction.confidence).toBeLessThanOrEqual(1);
    }
  });

  it("produit au moins une prédiction franche sur le jeu d'entrées", () => {
    // Garde-fou : si la formule redevient constante, la confiance ci-dessus
    // serait vérifiée sans rien dire. Les extrêmes doivent trancher.
    const confidences = INPUTS.map((input) => builtinPredict(input).confidence);
    expect(Math.max(...confidences)).toBeGreaterThan(0.5);
    expect(Math.min(...confidences)).toBeLessThan(1);
  });

  it("propage la source demandée", () => {
    expect(builtinPredict(INPUTS[0], "custom").source).toBe("custom");
    expect(builtinPredict(INPUTS[0], "onnx").source).toBe("onnx");
  });
});
