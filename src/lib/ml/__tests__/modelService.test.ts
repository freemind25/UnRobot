import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

const ort = vi.hoisted(() => {
  const create = vi.fn();
  const tensor = vi.fn();
  return { create, tensor };
});

vi.mock("onnxruntime-web", () => ({
  env: { wasm: { wasmPaths: "" } },
  InferenceSession: { create: ort.create },
  Tensor: class {
    constructor(
      public type: string,
      public data: Float32Array,
      public dims: number[],
    ) {
      ort.tensor(type, data, dims);
    }
  },
}));

import {
  initModelService,
  runInference,
  getModelState,
  getModelInfo,
  resetModelService,
} from "../modelService";
import { FEATURE_DIM } from "../featureExtractor";

const scores = [55, 40, 62, 48, 51, 44, 58];

function okResponse() {
  return { ok: true } as Response;
}

function notFound() {
  return { ok: false } as Response;
}

beforeEach(() => {
  resetModelService();
  ort.create.mockReset();
  ort.tensor.mockReset();
  vi.stubGlobal("fetch", vi.fn(async () => notFound()));
  vi.spyOn(console, "log").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("initModelService", () => {
  it("retombe sur le modèle embarqué quand aucun ONNX n'est servi", async () => {
    const info = await initModelService();

    expect(info.source).toBe("builtin");
    expect(info.name).toBe("UnRobot Neural v1.0");
    expect(info.inputShape).toEqual([1, FEATURE_DIM]);
    expect(getModelState()).toBe("ready");
    // Les trois candidats sont sondés avant d'abandonner
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(ort.create).not.toHaveBeenCalled();
  });

  it("charge le premier candidat ONNX disponible", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => okResponse()));
    const session = { inputNames: ["features"], outputNames: ["logit"], run: vi.fn() };
    ort.create.mockResolvedValue(session);

    const info = await initModelService();

    expect(ort.create).toHaveBeenCalledWith("/models/ai-detector-v3.onnx", {
      executionProviders: ["wasm"],
      graphOptimizationLevel: "all",
    });
    expect(info).toMatchObject({
      source: "onnx",
      name: "XGBoost v3 (enriched)",
      version: "3.0.0",
      inputShape: [1, FEATURE_DIM],
    });
    expect(getModelState()).toBe("onnx-ready");
  });

  it("passe au candidat suivant quand la session échoue", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => okResponse()));
    ort.create.mockRejectedValueOnce(new Error("corrupt graph"));
    ort.create.mockResolvedValueOnce({
      inputNames: ["features"],
      outputNames: ["logit"],
      run: vi.fn(),
    });

    const info = await initModelService();

    expect(ort.create).toHaveBeenCalledTimes(2);
    expect(info.source).toBe("onnx");
    expect(info.version).toBe("2.1.0");
  });

  it("est idempotent et réutilise l'initialisation en cours", async () => {
    await initModelService();
    const fetchCalls = vi.mocked(fetch).mock.calls.length;
    await Promise.all([initModelService(), initModelService()]);

    expect(fetch).toHaveBeenCalledTimes(fetchCalls);
    expect(getModelInfo()).not.toBeNull();
  });
});

describe("runInference", () => {
  it("utilise le prédicteur custom quand il est fourni", async () => {
    const prediction = await runInference("Un texte quelconque.", scores, () => 0.75);

    expect(prediction.source).toBe("custom");
    expect(prediction.aiProbability).toBe(0.75);
    expect(prediction.score).toBe(75);
    expect(prediction.confidence).toBeCloseTo(0.5, 10);
    expect(prediction.inferenceTimeMs).toBeGreaterThanOrEqual(0);
  });

  it("renvoie le modèle embarqué en l'absence de modèle ONNX", async () => {
    const prediction = await runInference("Un texte quelconque, assez long pour être analysé.", scores);

    expect(prediction.source).toBe("builtin");
    expect(prediction.aiProbability).toBeGreaterThanOrEqual(0);
    expect(prediction.aiProbability).toBeLessThanOrEqual(1);
    expect(prediction.score).toBe(Math.round(prediction.aiProbability * 100));
  });

  it("applique la sigmoïde sur une sortie unique ONNX", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => okResponse()));
    const run = vi.fn();
    run.mockResolvedValue({ logit: { dims: [1, 1], data: new Float32Array([2]) } });
    ort.create.mockResolvedValue({ inputNames: ["features"], outputNames: ["logit"], run });

    const prediction = await runInference("Un texte quelconque.", scores);

    expect(run).toHaveBeenCalledTimes(1);
    expect(Object.keys(run.mock.calls[0][0] as object)).toEqual(["features"]);
    expect(ort.tensor).toHaveBeenCalledWith("float32", expect.anything(), [1, FEATURE_DIM]);
    expect(prediction.source).toBe("onnx");
    expect(prediction.aiProbability).toBeCloseTo(1 / (1 + Math.exp(-2)), 10);
    // Confiance = éloignement de 0.5, jamais l'inverse
    expect(prediction.confidence).toBeCloseTo(2 * Math.abs(1 / (1 + Math.exp(-2)) - 0.5), 10);
    expect(prediction.inferenceTimeMs).toBe(0);
  });

  it("lit P(IA) dans la sortie `probabilities` du contrat v3 [label, probabilities]", async () => {
    // Contrat relevé sur public/models/ai-detector-v3.onnx (onnxruntime-web) :
    // label int64 [1], probabilities float32 [1, 2].
    vi.stubGlobal("fetch", vi.fn(async () => okResponse()));
    const run = vi.fn();
    run.mockResolvedValue({
      label: { dims: [1], type: "int64", data: BigInt64Array.from([1n]) },
      probabilities: { dims: [1, 2], type: "float32", data: new Float32Array([0.011, 0.989]) },
    });
    ort.create.mockResolvedValue({
      inputNames: ["float_input"],
      outputNames: ["label", "probabilities"],
      run,
    });

    const prediction = await runInference("Un texte quelconque.", scores);

    expect(prediction.source).toBe("onnx");
    // Float32 stocke 0.989 en 0.9890000224…
    expect(prediction.aiProbability).toBeCloseTo(0.989, 5);
    expect(prediction.score).toBe(99);
    expect(prediction.confidence).toBeCloseTo(
      2 * Math.abs(prediction.aiProbability - 0.5),
      10,
    );
  });

  it("retombe sur le modèle embarqué si la seule sortie est un label entier", async () => {
    // Un label int64 (BigInt en JS) n'est pas exploitable comme probabilité :
    // l'inférence échoue et le repli embarqué prend le relais.
    vi.stubGlobal("fetch", vi.fn(async () => okResponse()));
    const run = vi.fn();
    run.mockResolvedValue({ label: { dims: [1], type: "int64", data: BigInt64Array.from([1n]) } });
    ort.create.mockResolvedValue({ inputNames: ["float_input"], outputNames: ["label"], run });

    const prediction = await runInference("Un texte quelconque.", scores);

    expect(prediction.source).toBe("builtin");
  });

  it("déduit P(IA) par softmax quand la sortie à deux classes est seule", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => okResponse()));
    const run = vi.fn(async () => ({
      logits: { dims: [1, 2], data: new Float32Array([1, 3]) },
    }));
    ort.create.mockResolvedValue({ inputNames: ["features"], outputNames: ["logits"], run });

    const prediction = await runInference("Un texte quelconque.", scores);

    const expected = Math.exp(3) / (Math.exp(1) + Math.exp(3));
    expect(prediction.aiProbability).toBeCloseTo(expected, 10);
    expect(prediction.score).toBe(88);
  });

  it("retombe sur le modèle embarqué si l'inférence ONNX lève", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => okResponse()));
    const run = vi.fn(async () => {
      throw new Error("wasm crash");
    });
    ort.create.mockResolvedValue({ inputNames: ["features"], outputNames: ["logit"], run });

    const prediction = await runInference("Un texte quelconque.", scores);

    expect(run).toHaveBeenCalledTimes(1);
    expect(prediction.source).toBe("builtin");
  });
});

describe("resetModelService", () => {
  it("remet le service à l'état initial", async () => {
    await initModelService();
    expect(getModelState()).not.toBe("idle");

    resetModelService();

    expect(getModelState()).toBe("idle");
    expect(getModelInfo()).toBeNull();
  });
});
