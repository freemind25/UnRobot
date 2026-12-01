/**
 * Model Service — ONNX inference with cascade loading (v3 → v2 → v1 → builtin).
 *
 * v3: XGBoost enriched (38-dim, Arabic-aligned, F1=0.97)
 * v2: XGBoost (38-dim, F1=0.91)
 * v1: RoBERTa INT8 (512-dim, legacy)
 * builtin: Tiny logistic regression fallback (~2 KB)
 */
import type { MLPrediction, ModelInfo, ModelState, ModelSource } from "./types";
import { extractFeatures, FEATURE_DIM } from "./featureExtractor";
import { builtinPredict } from "./builtinModel";
import { confidenceFromProbability } from "./confidence";

// ── State ────────────────────────────────────────────────────────

let onnxSession: unknown = null;
let currentState: ModelState = "idle";
let currentInfo: ModelInfo | null = null;
let initP: Promise<void> | null = null;

// ── ONNX model candidates (tried in order) ──────────────────────

const ONNX_CANDIDATES = [
  { path: "/models/ai-detector-v3.onnx", name: "XGBoost v3 (enriched)", version: "3.0.0" },
  { path: "/models/ai-detector-v2.onnx", name: "XGBoost v2", version: "2.1.0" },
  { path: "/models/ai-detector.onnx", name: "RoBERTa AI Detector", version: "1.0.0" },
];

// ── Sigmoid helper ───────────────────────────────────────────────

function sig(x: number): number {
  return 1 / (1 + Math.exp(-Math.max(-500, Math.min(500, x))));
}

function makePrediction(p: number, source: ModelSource, inferenceTimeMs: number): MLPrediction {
  return {
    aiProbability: p,
    score: Math.round(p * 100),
    source,
    confidence: confidenceFromProbability(p),
    inferenceTimeMs,
  };
}

/** Dernière dimension d'une sortie ONNX, ou -1 si absente. */
function lastDim(out: { dims?: number[] }): number {
  const dims = out.dims;
  return dims && dims.length > 0 ? dims[dims.length - 1] : -1;
}

// ── Public API ───────────────────────────────────────────────────

export async function initModelService(): Promise<ModelInfo> {
  if (currentState === "ready" || currentState === "onnx-ready") return currentInfo!;
  if (initP) { await initP; return currentInfo!; }

  currentState = "loading";
  initP = tryOnnxCascade()
    .then(() => {
      if (currentState !== "onnx-ready") {
        currentState = "ready";
        currentInfo = {
          source: "builtin",
          name: "UnRobot Neural v1.0",
          version: "1.0.0",
          size: "~2 KB",
          inputShape: [1, FEATURE_DIM],
        };
      }
    })
    .catch(() => {
      currentState = "ready";
      currentInfo = {
        source: "builtin",
        name: "UnRobot Neural v1.0",
        version: "1.0.0",
        size: "~2 KB",
        inputShape: [1, FEATURE_DIM],
      };
    });

  await initP;
  return currentInfo!;
}

export async function runInference(
  text: string,
  heuristicScores: number[],
  customPredict?: (f: Float32Array) => number,
): Promise<MLPrediction> {
  if (currentState === "idle") await initModelService();

  const features = extractFeatures(text, heuristicScores);

  // Custom predictor (e.g., calibration script)
  if (customPredict) {
    const t = performance.now();
    const p = customPredict(features.flat);
    return makePrediction(p, "custom", Math.round((performance.now() - t) * 100) / 100);
  }

  // ONNX inference
  if (currentState === "onnx-ready" && onnxSession) {
    try {
      const ort = await import("onnxruntime-web");
      const sess = onnxSession as any;
      const tensor = new ort.Tensor("float32", features.flat, [1, FEATURE_DIM]);
      const res = await sess.run({ [sess.inputNames[0]]: tensor });
      const outNames = sess.outputNames as string[];
      const out = res[outNames[0]] as any;

      // Contrat du modèle v3 (onnxmltools, zipmap=False), relevé sur
      // public/models/ai-detector-v3.onnx : sorties ['label', 'probabilities'],
      // label int64 [1] et probabilities float32 [1, 2]. C'est donc la sortie
      // nommée `probabilities` qu'il faut lire, pas la première.
      const probs = res["probabilities"] as any;

      let p: number;
      if (probs && lastDim(probs) === 2) {
        p = probs.data[1]; // P(classe 1) = probabilité IA
      } else if (lastDim(out) === 2) {
        // Sortie unique à deux classes : softmax(logits)[1] = sigmoïde(b - a)
        p = sig(out.data[1] - out.data[0]);
      } else {
        p = sig(out.data[0]); // sortie unique (RoBERTa v1 ou logit brut)
      }

      return makePrediction(p, "onnx", 0);
    } catch {
      return builtinPredict(features, "builtin");
    }
  }

  return builtinPredict(features, "builtin");
}

export function getModelState(): ModelState { return currentState; }
export function getModelInfo(): ModelInfo | null { return currentInfo; }

export function resetModelService(): void {
  onnxSession = null;
  currentState = "idle";
  currentInfo = null;
  initP = null;
}

// ── Internal: try ONNX cascade ───────────────────────────────────

async function tryOnnxCascade(): Promise<void> {
  try {
    const ort = await import("onnxruntime-web");
    ort.env.wasm.wasmPaths = "/wasm/";

    for (const candidate of ONNX_CANDIDATES) {
      try {
        const r = await fetch(candidate.path, { method: "HEAD" });
        if (!r.ok) continue;

        const session = await ort.InferenceSession.create(candidate.path, {
          executionProviders: ["wasm"],
          graphOptimizationLevel: "all",
        });

        onnxSession = session;
        currentState = "onnx-ready";

        currentInfo = {
          source: "onnx",
          name: candidate.name,
          version: candidate.version,
          inputShape: [1, FEATURE_DIM],
        };

        console.log(`[modelService] Loaded ${candidate.name} from ${candidate.path}`);
        return;
      } catch {
        // This candidate failed, try next
        continue;
      }
    }
  } catch {
    // onnxruntime-web not available
  }
}