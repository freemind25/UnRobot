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
    return {
      aiProbability: p,
      score: Math.round(p * 100),
      source: "custom" as ModelSource,
      confidence: 2 * Math.abs(p - 0.5),
      inferenceTimeMs: Math.round((performance.now() - t) * 100) / 100,
    };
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
      const probName = outNames.find((name) => name === "probabilities");
      const probOut = probName ? (res[probName] as any) : undefined;

      let p: number;
      if (probOut && probOut.dims[probOut.dims.length - 1] === 2) {
        p = probOut.data[1] as number; // P(classe 1) = probabilité IA
      } else if (out.dims[out.dims.length - 1] === 2) {
        // Sortie unique à deux classes : logits → softmax
        const logits = out.data as Float32Array;
        const mx = Math.max(...logits);
        p = Math.exp(logits[1] - mx) / logits.reduce((s, v) => s + Math.exp(v - mx), 0);
      } else {
        // Sortie unique (RoBERTa v1 ou logit brut)
        p = sig(out.data[0]);
      }

      return {
        aiProbability: p,
        score: Math.round(p * 100),
        source: "onnx",
        confidence: 2 * Math.abs(p - 0.5),
        inferenceTimeMs: 0,
      };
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

        // Determine input shape from session
        const inputShape: number[] = [1, FEATURE_DIM];
        try {
          const inp = session.inputNames[0];
          const meta = (session as any)._session?.inputNames;
          // Try to get actual shape
        } catch { /* use default */ }

        currentInfo = {
          source: "onnx",
          name: candidate.name,
          version: candidate.version,
          inputShape,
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