/**
 * Style Distance Engine — compare deux textes via leurs empreintes stylistiques.
 * Produit un score de distance (0-100), similarité cosinus et distance euclidienne
 * normalisée, avec des deltas par dimension et un résumé lisible.
 */

import { analyzeText } from "@/lib/textAnalysis";

// ── Types publics ─────────────────────────────────────────────────────

/** Les 6 dimensions de l'empreinte stylistique UnRobot */
export interface StyleVector {
  sentenceLength: number;
  vocabularyDensity: number;
  connectorRate: number;
  repetitionRate: number;
  complexity: number;
  personalMarkers: number;
}

/** Résultat complet de la comparaison de style */
export interface StyleDistanceResult {
  cosineSimilarity: number;    // 0-1, 1 = identique
  euclideanDistance: number;   // 0-1 normalisée, 0 = identique
  styleDistance: number;       // 0-100, 0 = identique, 100 = complètement différent
  dimensionDeltas: Array<{ dimension: string; delta: number; description: string }>;
  summary: string;             // Résumé lisible en une ligne
}

// ── Constantes de normalisation ────────────────────────────────────────

/** Bornes connues pour chaque dimension → plage 0-1 */
const BOUNDS: Record<keyof StyleVector, [number, number]> = {
  sentenceLength:    [5, 40],     // mots par phrase
  vocabularyDensity: [0, 1],      // TTR, déjà 0-1
  connectorRate:     [0, 0.15],   // taux de connecteurs
  repetitionRate:    [0, 1],      // déjà 0-1
  complexity:        [3, 8],      // longueur moyenne des mots
  personalMarkers:   [0, 0.5],    // taux de marqueurs personnels
};

/** Libellés français pour chaque dimension */
const DIMENSION_LABELS: Record<keyof StyleVector, string> = {
  sentenceLength:    "Longueur de phrase",
  vocabularyDensity: "Densité lexicale",
  connectorRate:     "Taux de connecteurs",
  repetitionRate:    "Taux de répétition",
  complexity:        "Complexité",
  personalMarkers:   "Marqueurs personnels",
};

/** Unités / descriptions post-fixes pour chaque dimension */
const DIMENSION_UNITS: Record<keyof StyleVector, string> = {
  sentenceLength:    "mots/phrase",
  vocabularyDensity: "diversité lexicale",
  connectorRate:     "connecteurs",
  repetitionRate:    "répétition",
  complexity:        "complexité",
  personalMarkers:   "marqueurs personnels",
};

// ── Fonctions de normalisation ─────────────────────────────────────────

/** Normalise une valeur brute vers [0, 1] */
function normalizeValue(value: number, dim: keyof StyleVector): number {
  const [min, max] = BOUNDS[dim];
  if (max === min) return 0.5;
  return Math.max(0, Math.min(1, (value - min) / (max - min)));
}

// ── API publique ──────────────────────────────────────────────────────

/**
 * Convertit un fingerprint en vecteur normalisé [0-1]^6.
 */
export function vectorFromFingerprint(
  fp: { sentenceLength: number; vocabularyDensity: number; connectorRate: number; repetitionRate: number; complexity: number; personalMarkers: number },
): number[] {
  const dims: (keyof StyleVector)[] = [
    "sentenceLength",
    "vocabularyDensity",
    "connectorRate",
    "repetitionRate",
    "complexity",
    "personalMarkers",
  ];
  return dims.map((d) => normalizeValue(fp[d], d));
}

/**
 * Calcule la distance de style entre deux empreintes.
 */
export function computeStyleDistance(fp1: StyleVector, fp2: StyleVector): StyleDistanceResult {
  const v1 = vectorFromFingerprint(fp1);
  const v2 = vectorFromFingerprint(fp2);

  // 1. Similarité cosinus
  let dot = 0;
  let norm1 = 0;
  let norm2 = 0;
  for (let i = 0; i < 6; i++) {
    dot += v1[i] * v2[i];
    norm1 += v1[i] * v1[i];
    norm2 += v2[i] * v2[i];
  }
  const magnitude1 = Math.sqrt(norm1);
  const magnitude2 = Math.sqrt(norm2);
  const cosineSimilarity = magnitude1 === 0 || magnitude2 === 0 ? 0 : dot / (magnitude1 * magnitude2);

  // 2. Distance euclidienne normalisée (max possible = sqrt(6))
  let sqSum = 0;
  for (let i = 0; i < 6; i++) {
    sqSum += (v1[i] - v2[i]) ** 2;
  }
  const rawEuclidean = Math.sqrt(sqSum);
  const euclideanDistance = rawEuclidean / Math.sqrt(6);

  // 3. Score de distance principal (0-100)
  const styleDistance = (1 - cosineSimilarity) * 100;

  // 4. Deltas par dimension
  const dims: (keyof StyleVector)[] = [
    "sentenceLength",
    "vocabularyDensity",
    "connectorRate",
    "repetitionRate",
    "complexity",
    "personalMarkers",
  ];

  const dimensionDeltas = dims.map((dim) => {
    const rawDelta = fp1[dim] - fp2[dim];
    const delta = Math.abs(rawDelta);
    const sign = rawDelta >= 0 ? "+" : "-";
    const unit = DIMENSION_UNITS[dim];

    // Formatage adaptatif selon la dimension
    let description: string;
    if (dim === "sentenceLength") {
      description = `${sign}${delta.toFixed(1)} ${unit}`;
    } else if (dim === "vocabularyDensity") {
      description = `${sign}${(delta * 100).toFixed(1)}% ${unit}`;
    } else if (dim === "connectorRate") {
      description = `${sign}${(delta * 100).toFixed(1)}% ${unit}`;
    } else if (dim === "repetitionRate") {
      description = `${sign}${(delta * 100).toFixed(1)}% ${unit}`;
    } else if (dim === "complexity") {
      description = `${sign}${delta.toFixed(1)} lettres/mot`;
    } else {
      description = `${sign}${(delta * 100).toFixed(1)}% ${unit}`;
    }

    return {
      dimension: DIMENSION_LABELS[dim],
      delta,
      description,
    };
  });

  // 5. Résumé
  let summary: string;
  if (styleDistance < 15) {
    summary = "Styles très similaires";
  } else if (styleDistance < 30) {
    summary = "Styles proches";
  } else if (styleDistance < 50) {
    summary = "Styles modérément différents";
  } else {
    summary = "Styles très différents";
  }

  return {
    cosineSimilarity,
    euclideanDistance,
    styleDistance,
    dimensionDeltas,
    summary,
  };
}

/**
 * Compare deux textes bruts et retourne le résultat de distance
 * avec les deux empreintes stylistiques.
 */
export function compareTexts(
  text1: string,
  text2: string,
): { distance: StyleDistanceResult; fp1: StyleVector; fp2: StyleVector } {
  const result1 = analyzeText(text1);
  const result2 = analyzeText(text2);

  const fp1: StyleVector = { ...result1.styleFingerprint };
  const fp2: StyleVector = { ...result2.styleFingerprint };

  const distance = computeStyleDistance(fp1, fp2);

  return { distance, fp1, fp2 };
}

/**
 * Calcule les distances de style par paires entre tous les textes fournis.
 * Ne calcule que i < j (triangle supérieur) pour éviter les doublons.
 */
export function batchStyleDistances(
  texts: Array<{ text: string; label: string }>,
): Array<{ i: number; j: number; labelI: string; labelJ: string; distance: StyleDistanceResult }> {
  const results: Array<{ i: number; j: number; labelI: string; labelJ: string; distance: StyleDistanceResult }> = [];

  // Pré-calcul des empreintes
  const fingerprints = texts.map((t) => {
    const analysis = analyzeText(t.text);
    return { ...analysis.styleFingerprint } as StyleVector;
  });

  // Triangle supérieur
  for (let i = 0; i < texts.length; i++) {
    for (let j = i + 1; j < texts.length; j++) {
      results.push({
        i,
        j,
        labelI: texts[i].label,
        labelJ: texts[j].label,
        distance: computeStyleDistance(fingerprints[i], fingerprints[j]),
      });
    }
  }

  return results;
}