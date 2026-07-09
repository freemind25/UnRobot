/**
 * Module Style Drift — mesure la dérive entre le texte courant
 * et la moyenne historique des empreintes stockées (fingerprintDB).
 *
 * Poids 0 (observationnel) — nécessite au moins une empreinte en base.
 *
 * NOTE : L'interface AnalysisModule.execute est synchrone, mais fingerprintDB
 * est asynchrone (IndexedDB). Ce module utilise un cache en mémoire qui doit
 * être pré-chargé via `refreshDriftCache()`.
 */

import type { AnalysisModule, AnalysisContext, AnalysisModuleResult } from "./AnalysisModule";
import type { StoredFingerprint } from "./fingerprintDB";
import { WEIGHTED_CONNECTORS } from "./connectors";

// ── Cache pour les empreintes historiques (pré-chargées de manière asynchrone) ──

let cachedHistory: StoredFingerprint[] | null | undefined = undefined;
// undefined = pas encore chargé ; null = chargé mais vide

/**
 * Pré-charge toutes les empreintes depuis IndexedDB.
 * À appeler avant execute() pour que le module puisse comparer.
 * Résout immédiatement si le cache est déjà à jour.
 */
export async function refreshDriftCache(): Promise<void> {
  try {
    const { fingerprintDB } = await import("@/lib/fingerprintDB");
    cachedHistory = (await fingerprintDB.getAll()) ?? null;
  } catch {
    cachedHistory = null;
  }
}

/** Réinitialise le cache (utile après suppression de profils). */
export function clearDriftCache(): void {
  cachedHistory = undefined;
}

// ── Helpers ──────────────────────────────────────────────────────────

const PERSONAL_RE = /\b(je|nous|notre|nos|mon|ma|mes|moi)\b/gi;

/** Compte les connecteurs pondérés dans un texte. */
function countConnectors(text: string): number {
  let count = 0;
  for (const { connector } of WEIGHTED_CONNECTORS) {
    const re = new RegExp(`\\b${connector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gi");
    const matches = text.match(re);
    if (matches) count += matches.length;
  }
  return count;
}

/** Bornes de normalisation (identiques à styleDistance / identityConfidence). */
const BOUNDS: Record<string, [number, number]> = {
  sentenceLength: [5, 40],
  vocabularyDensity: [0, 1],
  connectorRate: [0, 0.15],
  repetitionRate: [0, 1],
  complexity: [3, 8],
  personalMarkers: [0, 0.5],
};

const DIMS = [
  "sentenceLength",
  "vocabularyDensity",
  "connectorRate",
  "repetitionRate",
  "complexity",
  "personalMarkers",
] as const;

function normalize(value: number, dim: string): number {
  const [min, max] = BOUNDS[dim];
  if (max === min) return 0.5;
  return Math.max(0, Math.min(1, (value - min) / (max - min)));
}

/** Calcule la similarité cosinus entre deux vecteurs. */
function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const magA = Math.sqrt(normA);
  const magB = Math.sqrt(normB);
  if (magA === 0 || magB === 0) return 0;
  return dot / (magA * magB);
}

// ── Module ───────────────────────────────────────────────────────────

export const modStyleDrift: AnalysisModule = {
  id: "styleDrift",
  label: "Dérive de style",
  weight: 0.0, // observationnel

  execute(text: string, ctx: AnalysisContext): AnalysisModuleResult {
    // 1. Vérifier le cache
    if (cachedHistory === undefined || cachedHistory === null) {
      return { score: -1, data: { status: "no_history" } };
    }

    const history = cachedHistory;
    const { words, wordFreq, uniqueWords, sentenceLengths } = ctx;
    const wc = words.length;
    const sc = ctx.sentences.length;

    if (wc === 0 || sc === 0) {
      return { score: -1, data: { status: "no_history" } };
    }

    // 2. Calculer l'empreinte courante (6 dimensions)
    const currentSentenceLength =
      sentenceLengths.reduce((a, b) => a + b, 0) / sentenceLengths.length;
    const currentVocabularyDensity = uniqueWords.size / wc;
    const currentConnectorRate = countConnectors(text) / wc;

    // Taux de répétition = 1 - (hapax / uniques)
    const hapaxCount = [...wordFreq.values()].filter((v) => v === 1).length;
    const currentRepetitionRate = 1 - hapaxCount / uniqueWords.size;

    const currentComplexity = words.reduce((s, w) => s + w.length, 0) / wc;

    const personalPronouns = (text.match(PERSONAL_RE) || []).length;
    const currentPersonalMarkers = personalPronouns / sc;

    const currentValues = [
      currentSentenceLength,
      currentVocabularyDensity,
      currentConnectorRate,
      currentRepetitionRate,
      currentComplexity,
      currentPersonalMarkers,
    ];

    // 3. Calculer la moyenne historique
    const avgValues = DIMS.map((d) => {
      const sum = history.reduce((acc, fp) => acc + fp.fingerprint[d], 0);
      return sum / history.length;
    });

    // 4. Normaliser les deux vecteurs
    const vCurrent = currentValues.map((v, i) => normalize(v, DIMS[i]));
    const vAvg = avgValues.map((v, i) => normalize(v, DIMS[i]));

    // 5. Similarité cosinus → score de dérive
    const similarity = cosineSimilarity(vCurrent, vAvg);
    const driftScore = Math.round(similarity * 100);

    // 6. Deltas par dimension (différence absolue, non normalisée)
    const dimensionDeltas = JSON.stringify(
      DIMS.map((d, i) => ({
        dimension: d,
        delta: Math.abs(currentValues[i] - avgValues[i]),
      })),
    );

    return {
      score: driftScore,
      data: {
        status: "matched",
        similarity: Math.round(similarity * 1000) / 1000,
        historyCount: history.length,
        dimensionDeltas,
      },
    };
  },
};