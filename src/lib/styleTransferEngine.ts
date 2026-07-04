/**
 * UR-V4-3: Style Transfer Engine (Specification + Foundation)
 *
 * Transfers the linguistic style from a reference text to a target text
 * while preserving semantic content. Unlike humanization (which removes
 * AI markers), style transfer IMPOSES a specific style.
 *
 * NOTE: Full style transfer requires NLP models beyond current scope.
 * This module provides the specification, analysis, and foundation that
 * can be extended with ML models in the future.
 */

import {
  computeAdvancedFingerprint,
  compareFingerprints,
  type AdvancedFingerprint,
  type FingerprintComparison,
} from "./v4Fingerprint";

// ── Public types ──────────────────────────────────────────────────────────

export interface StyleProfile {
  id: string;
  name: string;
  fingerprint: AdvancedFingerprint;
  sampleText: string;
  wordCount: number;
  language: "fr" | "en";
}

export interface TransferTransformation {
  category: "syntax" | "rhythm" | "lexical" | "stylistic";
  feature: string;
  currentValue: number;
  targetValue: number;
  difficulty: "easy" | "medium" | "hard";
  techniques: string[];
}

export interface TransferPlan {
  sourceFingerprint: AdvancedFingerprint;
  targetFingerprint: AdvancedFingerprint;
  differences: FingerprintComparison["differences"];
  transformations: TransferTransformation[];
  overallFeasibility: number;
}

// ── Helpers ───────────────────────────────────────────────────────────────

const round = (n: number, d = 2) =>
  Math.round(n * 10 ** d) / 10 ** d;

/** Detect language from text (simple heuristic). */
function detectLanguage(text: string): "fr" | "en" {
  const frMarkers = (text.match(/\b(le|la|les|un|une|des|est|dans|que|qui|et|pour|pas)\b/gi) || []).length;
  const enMarkers = (text.match(/\b(the|and|of|to|is|in|that|it|was|for|on)\b/gi) || []).length;
  return frMarkers > enMarkers ? "fr" : "en";
}

/** Extract word tokens. */
function extractWords(text: string): string[] {
  return (
    text.toLowerCase().match(/\b[\wàâäéèêëîïôöùûüç']+\b/gi) || []
  );
}

// ── Feature category mapping ──────────────────────────────────────────────

const CATEGORY_FEATURES: Record<string, Record<string, "syntax" | "rhythm" | "lexical" | "stylistic">> = {
  syntax: {
    subjectFirstRate: "syntax",
    adverbFirstRate: "syntax",
    prepositionalStartRate: "syntax",
    subordinateRate: "syntax",
    interrogativeRate: "syntax",
    imperativeRate: "syntax",
  },
  rhythm: {
    sentenceLengthCV: "rhythm",
    punctuationPer100Words: "rhythm",
    avgClauseCount: "rhythm",
    shortSentenceRate: "rhythm",
    longSentenceRate: "rhythm",
  },
  lexical: {
    hapaxLegomenaRate: "lexical",
    functionalWordRate: "lexical",
    abstractWordRate: "lexical",
    avgWordLength: "lexical",
    typeTokenRatio: "lexical",
  },
  stylistic: {
    firstPersonRate: "stylistic",
    passiveRate: "stylistic",
    nominalizationRate: "stylistic",
    hedgingRate: "stylistic",
    exclamationRate: "stylistic",
  },
};

const TECHNIQUES_MAP: Record<string, Record<string, string[]>> = {
  syntax: {
    subjectFirstRate: [
      "Restructurer les phrases pour placer le sujet en premier",
      "Remplacer les ouvertures par des syntagmes nominaux sujet",
    ],
    adverbFirstRate: [
      "Ajouter des adverbes en début de phrase (e.g., « Souvent, », « En général, »)",
      "Utiliser des marqueurs d'opinion en ouverture",
    ],
    prepositionalStartRate: [
      "Commencer des phrases par des groupes prépositionnels",
      "Utiliser des locutions prépositives (e.g., « Dans ce contexte, », « À propos de »)",
    ],
    subordinateRate: [
      "Ajouter des propositions subordonnées (relatives, causales, concessives)",
      "Introduire des compléments de temps ou de cause",
    ],
    interrogativeRate: [
      "Transformer des affirmations en questions rhétoriques",
      "Ajouter des questions directes ou indirectes",
    ],
    imperativeRate: [
      "Utiliser l'impératif pour les instructions ou conseils",
      "Reformuler en mode injonctif",
    ],
  },
  rhythm: {
    sentenceLengthCV: [
      "Varier les longueurs de phrases (alterner courtes et longues)",
      "Découper les phrases longues ou fusionner les phrases courtes",
    ],
    punctuationPer100Words: [
      "Ajouter des virgules pour les incises et énumérations",
      "Utiliser des deux-points pour les explications",
    ],
    avgClauseCount: [
      "Ajouter des propositions coordonnées ou subordonnées",
      "Enrichir les phrases avec des compléments circonstanciels",
    ],
    shortSentenceRate: [
      "Créer des phrases courtes percutantes",
      "Découper les phrases avec des points avant les conjonctions",
    ],
    longSentenceRate: [
      "Combiner des phrases courtes avec des connecteurs",
      "Ajouter des relatives et des incises",
    ],
  },
  lexical: {
    hapaxLegomenaRate: [
      "Diversifier le vocabulaire (éviter les répétitions)",
      "Introduire des synonymes et des termes variés",
    ],
    functionalWordRate: [
      "Remplacer des mots-outils par des mots de contenu",
      "Condenser les tournures impersonnelles",
    ],
    abstractWordRate: [
      "Ajouter des termes abstraits (concepts, valeurs, principes)",
      "Utiliser un vocabulaire plus conceptuel",
    ],
    avgWordLength: [
      "Utiliser des mots plus longs et précis",
      "Remplacer les termes courants par des équivalents plus riches",
    ],
    typeTokenRatio: [
      "Augmenter la diversité lexicale",
      "Éviter de répéter les mêmes mots",
    ],
  },
  stylistic: {
    firstPersonRate: [
      "Ajouter des marques de première personne (je, nous, mon, notre)",
      "Exprimer des opinions personnelles",
    ],
    passiveRate: [
      "Transformer les actives en passives (ou inversement)",
      "Utiliser la forme pronominale",
    ],
    nominalizationRate: [
      "Transformer des verbes en noms (e.g., « décider » → « décision »)",
      "Utiliser des dérivés en -tion, -ment, -ité",
    ],
    hedgingRate: [
      "Ajouter des modaux (peut-être, probablement, semble)",
      "Utiliser des expressions d'incertitude",
    ],
    exclamationRate: [
      "Ajouter des phrases exclamatives pour l'émotion",
      "Utiliser des interjections",
    ],
  },
};

// ── Difficulty assessment ──────────────────────────────────────────────────

function assessDifficulty(
  category: string,
  feature: string,
  current: number,
  target: number
): "easy" | "medium" | "hard" {
  const delta = Math.abs(target - current);

  // Features that are inherently harder to change
  const hardFeatures = new Set([
    "typeTokenRatio",
    "hapaxLegomenaRate",
    "avgWordLength",
    "functionalWordRate",
  ]);
  if (hardFeatures.has(feature)) {
    if (delta > 0.15) return "hard";
    if (delta > 0.08) return "medium";
    return "easy";
  }

  // Rhythmic features are medium difficulty
  if (category === "rhythm") {
    if (delta > 0.3) return "hard";
    if (delta > 0.15) return "medium";
    return "easy";
  }

  // Default
  if (delta > 0.2) return "hard";
  if (delta > 0.1) return "medium";
  return "easy";
}

// ── Public API ────────────────────────────────────────────────────────────

/**
 * Extrait le profil stylistique à partir d'un texte de référence.
 */
export function analyzeStyleProfile(
  text: string,
  name?: string
): StyleProfile {
  const fingerprint = computeAdvancedFingerprint(text);
  const words = extractWords(text);
  const language = detectLanguage(text);

  return {
    id: `sp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: name || "Profil sans nom",
    fingerprint,
    sampleText: text,
    wordCount: words.length,
    language,
  };
}

/**
 * Crée un plan détaillé de transfert de style.
 * Identifie les différences entre les deux profils et propose
 * des transformations pour rapprocher le style source du style cible.
 */
export function createTransferPlan(
  source: StyleProfile,
  target: StyleProfile
): TransferPlan {
  const comparison = compareFingerprints(
    source.fingerprint,
    target.fingerprint
  );

  const transformations: TransferTransformation[] = [];

  // Build a flat map of source and target features
  const sourceFlat = flattenFingerprint(source.fingerprint);
  const targetFlat = flattenFingerprint(target.fingerprint);

  for (const diff of comparison.differences) {
    const category = getCategoryForFeature(diff.feature);
    if (!category) continue;

    const currentValue = sourceFlat[diff.feature] ?? 0;
    const targetValue = targetFlat[diff.feature] ?? 0;
    const featureName = diff.feature.split(".")[1] || diff.feature;

    const difficulty = assessDifficulty(
      category,
      featureName,
      currentValue,
      targetValue
    );

    const techniques =
      TECHNIQUES_MAP[category]?.[featureName] || [
        "Ajuster manuellement cette caractéristique stylistique",
      ];

    transformations.push({
      category,
      feature: featureName,
      currentValue: round(currentValue, 4),
      targetValue: round(targetValue, 4),
      difficulty,
      techniques,
    });
  }

  // Also check features that are within tolerance but have notable differences
  const checkedFeatures = new Set(comparison.differences.map((d) => d.feature));
  for (const [feature, targetVal] of Object.entries(targetFlat)) {
    if (checkedFeatures.has(feature)) continue;
    const sourceVal = sourceFlat[feature] ?? 0;
    const delta = Math.abs(sourceVal - targetVal);
    if (delta > 0.05) {
      const category = getCategoryForFeature(feature);
      if (!category) continue;
      const featureName = feature.split(".")[1] || feature;
      transformations.push({
        category,
        feature: featureName,
        currentValue: round(sourceVal, 4),
        targetValue: round(targetVal, 4),
        difficulty: assessDifficulty(category, featureName, sourceVal, targetVal),
        techniques:
          TECHNIQUES_MAP[category]?.[featureName] || [
            "Ajuster manuellement cette caractéristique stylistique",
          ],
      });
    }
  }

  // Sort by delta magnitude descending
  transformations.sort(
    (a, b) => Math.abs(b.targetValue - b.currentValue) - Math.abs(a.targetValue - a.currentValue)
  );

  return {
    sourceFingerprint: source.fingerprint,
    targetFingerprint: target.fingerprint,
    differences: comparison.differences,
    transformations,
    overallFeasibility: estimateTransferFeasibilityFromTransformations(transformations),
  };
}

/**
 * Estime la faisabilité du transfert (0-100).
 * Plus le score est élevé, plus le transfert est faisable.
 */
export function estimateTransferFeasibility(plan: TransferPlan): number {
  return plan.overallFeasibility;
}

// ── Internal helpers ───────────────────────────────────────────────────────

function flattenFingerprint(
  fp: AdvancedFingerprint
): Record<string, number> {
  const flat: Record<string, number> = {};
  for (const [cat, obj] of Object.entries(fp)) {
    for (const [key, val] of Object.entries(obj)) {
      flat[`${cat}.${key}`] = val as number;
    }
  }
  return flat;
}

function getCategoryForFeature(
  feature: string
): "syntax" | "rhythm" | "lexical" | "stylistic" | null {
  const prefix = feature.split(".")[0];
  if (prefix in CATEGORY_FEATURES) {
    return prefix as "syntax" | "rhythm" | "lexical" | "stylistic";
  }
  // Also check basic category — but basic features are not in the transfer plan
  return null;
}

function estimateTransferFeasibilityFromTransformations(
  transformations: TransferTransformation[]
): number {
  if (transformations.length === 0) return 100;

  let totalPenalty = 0;

  for (const t of transformations) {
    const delta = Math.abs(t.targetValue - t.currentValue);
    const magnitude = Math.min(delta / 0.5, 1); // normalise to 0-1

    let difficultyPenalty: number;
    switch (t.difficulty) {
      case "easy":
        difficultyPenalty = magnitude * 3;
        break;
      case "medium":
        difficultyPenalty = magnitude * 7;
        break;
      case "hard":
        difficultyPenalty = magnitude * 15;
        break;
    }
    totalPenalty += difficultyPenalty;
  }

  // Feasibility: 100 minus accumulated penalty, clamped
  const feasibility = Math.max(0, Math.min(100, round(100 - totalPenalty, 1)));
  return feasibility;
}