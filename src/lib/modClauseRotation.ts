/**
 * Module Clause Rotation — Diversifie la structure des phrases en faisant
 * varier l'ordre des propositions/clauses.
 *
 * L'IA tend à produire des structures de phrases très régulières et prévisibles.
 * La rotation des clauses brise ces patterns tout en conservant le sens.
 *
 * Utilisation : peut être appliqué en amont de l'analyse ou comme suggestion
 * de réécriture dans les rapports.
 */

import type { AnalysisModule, AnalysisContext, AnalysisModuleResult } from "./AnalysisModule";
import { clampScore as clamp } from "./utils";
import {
  AI_PHRASE_PATTERNS,
  ROTATABLE_CONNECTORS,
  type RotatableConnector,
} from "./textDiversification";

export const clauseRotationModule: AnalysisModule = {
  id: "clauseRotation",
  label: "Rotation des clauses",
  weight: 0.02,

  execute(text: string, ctx: AnalysisContext): AnalysisModuleResult {
    let rotationCount = 0;
    let aiPatternHits = 0;

    // Détecter et compter les patterns IA récurrents
    for (const pattern of AI_PHRASE_PATTERNS) {
      const matches = text.match(pattern);
      if (matches) aiPatternHits += matches.length;
    }

    // Rotation des connecteurs dans les phrases
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);

    const newSentences: string[] = [];
    for (const sentence of sentences) {
      const lower = sentence.toLowerCase();
      let hasRotatableConnector = false;
      let foundConnector = "";
      let connectorPosition = -1;

      // Trouver quel connecteur rotatif est présent
      for (let i = 0; i < ROTATABLE_CONNECTORS.length; i++) {
        const conn = ROTATABLE_CONNECTORS[i];
        const regex = new RegExp(`(${conn})\\s`, "i");
        const match = lower.match(regex);
        if (match) {
          hasRotatableConnector = true;
          foundConnector = conn;
          connectorPosition = i;
          break;
        }
      }

      if (hasRotatableConnector && sentence.split(" ").length > 8) {
        // Faire pivoter le connecteur vers le suivant dans la liste
        const nextIndex = (connectorPosition + 1) % ROTATABLE_CONNECTORS.length;
        const connectorRegex = new RegExp(`(${foundConnector})\\s`, "i");
        const rotatedSentence = sentence.replace(connectorRegex, `${ROTATABLE_CONNECTORS[nextIndex]} `);
        newSentences.push(rotatedSentence);
        rotationCount++;
      } else {
        newSentences.push(sentence);
      }
    }

    const transformedText = newSentences.join(" ");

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
        originalSentenceCount: sentences.length,
        transformedSentenceCount: newSentences.length,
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
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
  const newSentences: string[] = [];
  let rotationsApplied = 0;
  const connectorsFound: RotatableConnector[] = [];

  for (const sentence of sentences) {
    const lower = sentence.toLowerCase();
    let hasRotatableConnector = false;
    let foundConnector: RotatableConnector | null = null;
    let connectorPosition = -1;

    for (let i = 0; i < ROTATABLE_CONNECTORS.length; i++) {
      const conn = ROTATABLE_CONNECTORS[i];
      const regex = new RegExp(`(${conn})\\s`, "i");
      const match = lower.match(regex);
      if (match) {
        hasRotatableConnector = true;
        foundConnector = conn;
        connectorPosition = i;
        connectorsFound.push(conn);
        break;
      }
    }

    if (hasRotatableConnector) {
      if (options.rotateAll) {
        // Faire pivoter vers le connecteur suivant
        const nextIndex = (connectorPosition + 1) % ROTATABLE_CONNECTORS.length;
        const connectorRegex = new RegExp(`(${foundConnector})\\s`, "i");
        const rotatedSentence = sentence.replace(connectorRegex, `${ROTATABLE_CONNECTORS[nextIndex]} `);
        newSentences.push(rotatedSentence);
        rotationsApplied++;
      } else {
        newSentences.push(sentence);
      }
    } else {
      newSentences.push(sentence);
    }
  }

  return {
    transformedText: newSentences.join(" "),
    rotationsApplied,
    connectorsFound,
  };
}
