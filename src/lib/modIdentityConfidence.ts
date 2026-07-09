/**
 * Module Identity Confidence — mesure la correspondance entre le texte courant
 * et un profil linguistique stocké (empreinte fingerprintDB).
 *
 * Poids 0 (observationnel) — nécessite un profil stocké pour être significatif.
 *
 * NOTE : L'interface AnalysisModule.execute est synchrone, mais fingerprintDB
 * est asynchrone (IndexedDB). Ce module utilise un cache en mémoire qui doit
 * être pré-chargé via `refreshCache()`.
 */

import type { AnalysisModule, AnalysisContext, AnalysisModuleResult } from "./AnalysisModule";
import type { StoredFingerprint } from "./fingerprintDB";
import { WEIGHTED_CONNECTORS } from "./connectors";

// ── Cache pour le fingerprint stocké (pré-chargé de manière asynchrone) ──

let cachedStored: StoredFingerprint | null | undefined = undefined;
// undefined = pas encore chargé ; null = chargé mais vide

/**
 * Pré-charge le fingerprint le plus récent depuis IndexedDB.
 * À appeler avant execute() pour que le module puisse comparer.
 * Résout immédiatement si le cache est déjà à jour.
 */
export async function refreshIdentityCache(): Promise<void> {
  try {
    const { fingerprintDB } = await import("@/lib/fingerprintDB");
    cachedStored = (await fingerprintDB.getLatest()) ?? null;
  } catch {
    cachedStored = null;
  }
}

/** Réinitialise le cache (utile après suppression d'un profil). */
export function clearIdentityCache(): void {
  cachedStored = undefined;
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

/** Normalise une valeur brute vers [0, 1] selon les bornes de styleDistance. */
const BOUNDS: Record<string, [number, number]> = {
  sentenceLength: [5, 40],
  vocabularyDensity: [0, 1],
  connectorRate: [0, 0.15],
  repetitionRate: [0, 1],
  complexity: [3, 8],
  personalMarkers: [0, 0.5],
};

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

export const modIdentityConfidence: AnalysisModule = {
  id: "identityConfidence",
  label: "Confiance identitaire",
  weight: 0.0,

  execute(text: string, ctx: AnalysisContext): AnalysisModuleResult {
    // 1. Vérifier le cache
    if (cachedStored === undefined) {
      // Pas encore chargé — tenter un chargement synchrone échouera, retourner no_profile
      return { score: -1, data: { status: "no_profile" } };
    }
    if (cachedStored === null) {
      return { score: -1, data: { status: "no_profile" } };
    }

    const stored = cachedStored;
    const { words, sentences, wordFreq, uniqueWords, sentenceLengths } = ctx;
    const wc = words.length;
    const sc = sentences.length;

    if (wc === 0 || sc === 0) {
      return { score: -1, data: { status: "no_profile" } };
    }

    // 2. Calculer l'empreinte courante
    const currentSentenceLength = sentenceLengths.reduce((a, b) => a + b, 0) / sentenceLengths.length;
    const currentVocabularyDensity = uniqueWords.size / wc;
    const currentConnectorRate = countConnectors(text) / wc;

    // Taux de répétition = 1 - (hapax / uniques)
    const hapaxCount = [...wordFreq.values()].filter((v) => v === 1).length;
    const currentRepetitionRate = 1 - hapaxCount / uniqueWords.size;

    const currentComplexity = words.reduce((s, w) => s + w.length, 0) / wc;

    const personalPronouns = (text.match(PERSONAL_RE) || []).length;
    const currentPersonalMarkers = personalPronouns / sc;

    // 3. Normaliser les deux empreintes (même bornes que styleDistance)
    const dims = [
      "sentenceLength",
      "vocabularyDensity",
      "connectorRate",
      "repetitionRate",
      "complexity",
      "personalMarkers",
    ] as const;

    const currentValues = [
      currentSentenceLength,
      currentVocabularyDensity,
      currentConnectorRate,
      currentRepetitionRate,
      currentComplexity,
      currentPersonalMarkers,
    ];

    const storedValues = dims.map((d) => stored.fingerprint[d]);

    const vCurrent = currentValues.map((v, i) => normalize(v, dims[i]));
    const vStored = storedValues.map((v, i) => normalize(v, dims[i]));

    // 4. Similarité cosinus
    const similarity = cosineSimilarity(vCurrent, vStored);
    const identityConfidence = Math.round(similarity * 100);

    // 5. Deltas par dimension (pour le data)
    const dimensionDeltas = JSON.stringify(
      dims.map((d, i) => ({
        dimension: d,
        delta: Math.abs(currentValues[i] - storedValues[i]),
      })),
    );

    return {
      score: identityConfidence,
      data: {
        status: "matched",
        similarity: Math.round(similarity * 1000) / 1000,
        storedLabel: stored.label,
        storedDate: stored.createdAt,
        dimensionDeltas,
      },
    };
  },
};