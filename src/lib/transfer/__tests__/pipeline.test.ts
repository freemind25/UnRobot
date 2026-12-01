import { describe, it, expect, vi } from "vitest";
import {
  trainCustomModel,
  loadCustomPredictor,
  formatCustomPrediction,
} from "../pipeline";
import type { CustomModel, LabeledText } from "../types";
import { FEATURE_DIM } from "../../ml/featureExtractor";

/** Sérialise des couches au format produit par `trainCustomModel`. */
function serialize(layers: Array<{ shape: number[]; data: number[] }>): string {
  return btoa(unescape(encodeURIComponent(JSON.stringify(layers))));
}

function model(weightsBase64: string): CustomModel {
  return {
    id: "test-model",
    name: "Modèle de test",
    version: "2.0.0",
    createdAt: "2026-01-01T00:00:00.000Z",
    sampleCount: 4,
    trainAccuracy: 1,
    valAccuracy: 1,
    weightsBase64,
    architecture: [2, 2, 1],
  };
}

function sample(text: string, label: "human" | "ai"): LabeledText {
  return { text, label, addedAt: "2026-01-01T00:00:00.000Z" };
}

const HUMAN_TEXTS = [
  "Hier soir, je me suis promené le long du canal avec ma sœur. On a parlé du vélo cassé et du chat du voisin, puis on est rentrés parce qu'il commençait à pleuvoir.",
  "Mon père répare la vieille mobylette dans le garage depuis trois semaines. Il jure que la pièce arrivera mardi, mais mardi dernier il disait déjà la même chose.",
  "J'ai raté mon train de 7h12 à cause d'un réveil mal réglé. Le contrôleur a été sympa, il m'a laissé monter dans le suivant sans supplément.",
];

const AI_TEXTS = [
  "Artificial intelligence plays a crucial role in modern society. It is important to note that these technologies transform industries and improve efficiency across many domains.",
  "In today's fast-paced world, effective communication is essential. Furthermore, organizations must adapt their strategies to remain competitive in a rapidly evolving landscape.",
  "Digital transformation represents a paradigm shift for enterprises. Moreover, leveraging data-driven insights enables stakeholders to optimize processes and foster innovation.",
];

function dataset(): LabeledText[] {
  return [
    ...HUMAN_TEXTS.map((t) => sample(t, "human")),
    ...AI_TEXTS.map((t) => sample(t, "ai")),
  ];
}

describe("trainCustomModel", () => {
  it("refuse un dataset de moins de 4 échantillons", async () => {
    await expect(trainCustomModel(dataset().slice(0, 3), { epochs: 1 })).rejects.toThrow(
      /Minimum 4 échantillons/,
    );
  });

  it("entraîne un modèle sérialisable aux dimensions de l'architecture", async () => {
    const trained = await trainCustomModel(dataset(), { epochs: 2 });

    expect(trained.architecture).toEqual([FEATURE_DIM, 32, 16, 1]);
    expect(trained.sampleCount).toBe(6);
    expect(trained.version).toBe("2.0.0");
    expect(trained.id).toEqual(expect.any(String));
    expect(trained.createdAt).toBe(new Date(trained.createdAt).toISOString());
    expect(trained.trainAccuracy).toBeGreaterThanOrEqual(0);
    expect(trained.trainAccuracy).toBeLessThanOrEqual(1);
    expect(trained.valAccuracy).toBeGreaterThanOrEqual(0);
    expect(trained.valAccuracy).toBeLessThanOrEqual(1);

    // 3 couches × (poids + biais)
    const weights = JSON.parse(
      decodeURIComponent(escape(atob(trained.weightsBase64))),
    ) as Array<{ shape: number[]; data: number[] }>;
    expect(weights.map((w) => w.shape)).toEqual([
      [FEATURE_DIM, 32],
      [32],
      [32, 16],
      [16],
      [16, 1],
      [1],
    ]);
    for (const layer of weights) {
      expect(layer.data).toHaveLength(layer.shape.reduce((a, b) => a * b, 1));
      expect(layer.data.every((v) => Number.isFinite(v))).toBe(true);
    }
  });

  it("remonte la progression à chaque époque", async () => {
    const onProgress = vi.fn();
    await trainCustomModel(dataset(), { epochs: 3 }, onProgress);

    expect(onProgress).toHaveBeenCalledTimes(3);
    const calls = onProgress.mock.calls.map(([p]) => p);
    expect(calls.map((p) => p.epoch)).toEqual([1, 2, 3]);
    for (const progress of calls) {
      expect(progress.totalEpochs).toBe(3);
      expect(progress.trainLoss).toBeGreaterThanOrEqual(0);
      expect(Number.isFinite(progress.trainLoss)).toBe(true);
      expect(progress.valAccuracy).toBeGreaterThanOrEqual(0);
      expect(progress.valAccuracy).toBeLessThanOrEqual(1);
      expect(progress.samplesPerSecond).toBeGreaterThan(0);
    }
  });

  it("produit un modèle rechargeable par loadCustomPredictor", async () => {
    const trained = await trainCustomModel(dataset(), { epochs: 2 });
    const predict = loadCustomPredictor(trained);
    const features = new Float32Array(FEATURE_DIM).fill(0.5);
    const probability = predict(features);

    expect(Number.isFinite(probability)).toBe(true);
    expect(probability).toBeGreaterThanOrEqual(0);
    expect(probability).toBeLessThanOrEqual(1);
  });
});

describe("loadCustomPredictor", () => {
  it("applique transposition, ReLU puis sigmoïde", () => {
    // Identité en entrée (2×2), somme des deux entrées en sortie (2×1).
    const weightsBase64 = serialize([
      { shape: [2, 2], data: [1, 0, 0, 1] },
      { shape: [2], data: [0, 0] },
      { shape: [2, 1], data: [1, 1] },
      { shape: [1], data: [0] },
    ]);
    const predict = loadCustomPredictor(model(weightsBase64));

    // sigmoïde(0.5 + 0.5) = 1 / (1 + e^-1)
    expect(predict(new Float32Array([0.5, 0.5]))).toBeCloseTo(1 / (1 + Math.exp(-1)), 10);
    expect(predict(new Float32Array([0.5, 0.5]))).toBeGreaterThan(0.5);
  });

  it("ignore les entrées en trop et complète les manquantes par zéro", () => {
    const weightsBase64 = serialize([
      { shape: [2, 2], data: [1, 0, 0, 1] },
      { shape: [2], data: [0, 0] },
      { shape: [2, 1], data: [1, 1] },
      { shape: [1], data: [0] },
    ]);
    const predict = loadCustomPredictor(model(weightsBase64));

    // Une seule entrée fournie : la seconde vaut 0 → sigmoïde(1)
    expect(predict(new Float32Array([1]))).toBeCloseTo(1 / (1 + Math.exp(-1)), 10);
    // Entrée vide : somme nulle → sigmoïde(0) = 0.5
    expect(predict(new Float32Array([]))).toBeCloseTo(0.5, 10);
  });

  it("gère un modèle à une seule couche (poids + biais seuls)", () => {
    const weightsBase64 = serialize([
      { shape: [2, 1], data: [1, 1] },
      { shape: [1], data: [0] },
    ]);
    const predict = loadCustomPredictor(model(weightsBase64));

    // sigmoïde(3 + 0) sur la couche de sortie
    expect(predict(new Float32Array([3, 0]))).toBeCloseTo(1 / (1 + Math.exp(-3)), 10);
  });

  it("ignore une paire poids/biais incomplète", () => {
    // Le dernier bloc n'a pas de biais : il est sauté, seule la première
    // couche est évaluée (la sortie reste celle de la dernière couche chargée).
    const weightsBase64 = serialize([
      { shape: [2, 1], data: [1, 1] },
      { shape: [1], data: [0] },
      { shape: [1, 1], data: [5] },
    ]);
    const predict = loadCustomPredictor(model(weightsBase64));

    expect(predict(new Float32Array([1, 1]))).toBeCloseTo(1 / (1 + Math.exp(-2)), 10);
  });
});

describe("formatCustomPrediction", () => {
  it("convertit une probabilité en résultat étiqueté custom", () => {
    expect(formatCustomPrediction(0.75)).toEqual({
      aiProbability: 0.75,
      confidence: 0.5,
      source: "custom",
    });
    expect(formatCustomPrediction(0.9)).toEqual({
      aiProbability: 0.9,
      confidence: 0.2,
      source: "custom",
    });
  });

  // Comportement actuel (partagé avec builtinPredict et modelService) : la
  // confiance est maximale quand la probabilité est à 0.5, donc à l'incertitude
  // maximale. Anomalie connue, non corrigée ici pour ne pas changer le produit.
  it("décrit la formule de confiance actuelle, inversée par rapport à l'intuition", () => {
    expect(formatCustomPrediction(0.5).confidence).toBe(1);
    expect(formatCustomPrediction(0).confidence).toBe(0);
    expect(formatCustomPrediction(1).confidence).toBe(0);
  });
});
