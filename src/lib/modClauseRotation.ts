/**
 * Module Clause Rotation — Diversifie la structure des phrases en faisant
 * varier l'ordre des propositions/clauses.
 *
 * L'IA tend à produire des structures de phrases très régulières et prévisibles.
 * La rotation des clauses brise ces patterns tout en conservant le sens.
 *
 * Utilisation : peut être appliqué en amont de l'analyse ou comme suggestion
 * de réécriture dans les rapports.
 *
 * Les transformations conservent la ponctuation et les espaces de chaque
 * phrase : concaténer les segments produits restitue exactement le texte
 * d'origine lorsqu'aucune rotation n'est appliquée.
 *
 * La rotation puise dans les alternatives naturelles de
 * `FR_AI_PHRASE_ALTERNATIVES` et écarte celles que `AI_PHRASE_PATTERNS`
 * compte : le texte produit ne réintroduit pas le signal pénalisé.
 */

import type { AnalysisModule, AnalysisContext, AnalysisModuleResult } from "./AnalysisModule";
import { clampScore as clamp } from "./utils";
import {
  AI_PHRASE_PATTERNS,
  FR_AI_PHRASE_ALTERNATIVES,
  ROTATABLE_CONNECTORS,
  type RotatableConnector,
} from "./textDiversification";

/** Nombre de mots à partir duquel le module pivote un connecteur. */
const MODULE_MIN_WORDS = 9;

/** Rotation à appliquer à une phrase. */
interface ConnectorRotation {
  /** Connecteur trouvé dans la phrase. */
  connector: RotatableConnector;
  /** Alternative naturelle retenue pour ce connecteur. */
  replacement: string;
  /** Corps de phrase avec le connecteur remplacé. */
  rotatedBody: string;
}

/**
 * Patterns IA compilés sans le drapeau `g` : `test()` sur une regex globale
 * dépend de `lastIndex` et donnerait des résultats alternés.
 */
const AI_PHRASE_TESTS = AI_PHRASE_PATTERNS.map(
  (pattern) => new RegExp(pattern.source, pattern.flags.replace("g", "")),
);

/** Indique si un fragment est lui-même compté comme pattern IA. */
function isAITypical(fragment: string): boolean {
  return AI_PHRASE_TESTS.some((pattern) => pattern.test(fragment));
}

/**
 * Alternative naturelle d'un connecteur : la première proposition de
 * `FR_AI_PHRASE_ALTERNATIVES` qui n'est pas elle-même un pattern IA.
 *
 * Pivoter vers le connecteur suivant de `ROTATABLE_CONNECTORS` ne ferait que
 * déplacer le signal compté par `aiPatternHits` : les douze connecteurs
 * rotatifs sont précisément ceux que le module pénalise.
 */
function naturalAlternative(connector: RotatableConnector): string {
  const alternatives = FR_AI_PHRASE_ALTERNATIVES[connector];
  return alternatives.find((alternative) => !isAITypical(alternative)) ?? alternatives[0];
}

/**
 * Découpe le texte en segments dont la concaténation reproduit exactement
 * l'entrée : chaque segment garde sa ponctuation finale et les espaces qui la
 * suivent.
 */
function splitSentenceSegments(text: string): string[] {
  return text.match(/[^.!?]*[.!?]+[\s]*|[^.!?]+$/g) ?? [];
}

/** Sépare le corps d'un segment de sa ponctuation/espaces de fin. */
function splitBodyAndSuffix(segment: string): { body: string; suffix: string } {
  const trailing = /[.!?]+[\s]*$/.exec(segment);
  if (!trailing) return { body: segment, suffix: "" };
  return { body: segment.slice(0, trailing.index), suffix: trailing[0] };
}

/**
 * Cherche le premier connecteur rotatif du corps de phrase (dans l'ordre de
 * `ROTATABLE_CONNECTORS`) et calcule sa rotation.
 */
function findConnectorRotation(body: string): ConnectorRotation | null {
  for (let i = 0; i < ROTATABLE_CONNECTORS.length; i++) {
    const connector = ROTATABLE_CONNECTORS[i];
    const match = new RegExp(`(${connector})\\s`, "i").exec(body);
    if (!match) continue;
    const replacement = naturalAlternative(connector);
    const rotatedBody =
      body.slice(0, match.index) + replacement + " " + body.slice(match.index + match[0].length);
    return { connector, replacement, rotatedBody };
  }
  return null;
}

/**
 * Transforme un segment : pivote au plus un connecteur si la phrase atteint
 * `minWords`, en conservant la ponctuation finale du segment.
 */
function transformSegment(
  segment: string,
  minWords: number,
): { text: string; rotation: ConnectorRotation | null } {
  const { body, suffix } = splitBodyAndSuffix(segment);
  if (body.trim().length === 0 || body.split(" ").length < minWords) {
    return { text: segment, rotation: null };
  }
  const rotation = findConnectorRotation(body);
  if (!rotation) return { text: segment, rotation: null };
  return { text: rotation.rotatedBody + suffix, rotation };
}

/** Indique si le segment contient du texte (hors ponctuation seule). */
function hasText(segment: string): boolean {
  return splitBodyAndSuffix(segment).body.trim().length > 0;
}

export const clauseRotationModule: AnalysisModule = {
  id: "clauseRotation",
  label: "Rotation des clauses",
  weight: 0.02,

  execute(text: string, ctx: AnalysisContext): AnalysisModuleResult {
    void ctx;

    let aiPatternHits = 0;

    // Détecter et compter les patterns IA récurrents
    for (const pattern of AI_PHRASE_PATTERNS) {
      const matches = text.match(pattern);
      if (matches) aiPatternHits += matches.length;
    }

    // Rotation des connecteurs, phrase par phrase, ponctuation préservée
    const transformedSegments: string[] = [];
    let rotationCount = 0;
    let sentenceCount = 0;

    for (const segment of splitSentenceSegments(text)) {
      if (!hasText(segment)) {
        transformedSegments.push(segment);
        continue;
      }
      sentenceCount++;
      const { text: transformed, rotation } = transformSegment(segment, MODULE_MIN_WORDS);
      if (rotation) rotationCount++;
      transformedSegments.push(transformed);
    }

    const transformedText = transformedSegments.join("");

    // Score : plus il y a de rotations, plus le texte diverge des patterns IA prévisibles
    const baseScore = 50; // Score neutre
    const rotationFactor = rotationCount * 3; // Chaque rotation ajoute 3 points de diversité
    const aiPenalty = aiPatternHits > 0 ? aiPatternHits * 2 : 0;
    const score = clamp(baseScore + rotationFactor - aiPenalty);

    return {
      score,
      data: {
        rotationCount,
        aiPatternHits,
        originalSentenceCount: sentenceCount,
        transformedSentenceCount: sentenceCount,
        transformedText,
      },
    };
  },
};

// Export utilitaire pour transformation manuelle
export function rotateConnectors(text: string, options: { rotateAll: boolean } = { rotateAll: false }): {
  transformedText: string;
  rotationsApplied: number;
  connectorsFound: RotatableConnector[];
} {
  const transformedSegments: string[] = [];
  const connectorsFound: RotatableConnector[] = [];
  let rotationsApplied = 0;

  for (const segment of splitSentenceSegments(text)) {
    const { text: transformed, rotation } = transformSegment(segment, 1);
    if (!rotation) {
      transformedSegments.push(segment);
      continue;
    }
    connectorsFound.push(rotation.connector);
    if (options.rotateAll) {
      transformedSegments.push(transformed);
      rotationsApplied++;
    } else {
      transformedSegments.push(segment);
    }
  }

  return {
    transformedText: transformedSegments.join(""),
    rotationsApplied,
    connectorsFound,
  };
}
