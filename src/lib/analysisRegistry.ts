/**
 * Registre des modules d'analyse.
 *
 * Pour ajouter un module :
 * 1. Créer un fichier src/lib/mod<X>.ts exportant un AnalysisModule
 * 2. L'importer ici
 * 3. L'inscrire dans le tableau analysisModules
 *
 */

import type { AnalysisModule, AnalysisContext, AnalysisModuleResult } from "./AnalysisModule";

export type { AnalysisModule, AnalysisContext, AnalysisModuleResult } from "./AnalysisModule";

import { clauseRotationModule } from "./modClauseRotation";
import { sentenceVariationModule } from "./modSentenceVariation";
import { lexicalRichnessModule } from "./modLexicalRichness";
import { repetitionModule } from "./modRepetition";
import { paragraphBalanceModule } from "./modParagraphBalance";
import { transitionDensityModule } from "./modTransitionDensity";
import { entropyModule } from "./modEntropy";
import { compressionRatioModule } from "./modCompressionRatio";
import { zipfModule } from "./modZipf";
import { passiveVoiceModule } from "./modPassiveVoice";
import { perfectionModule } from "./modPerfection";
import { voiceModule } from "./modVoice";
import { perplexityModule } from "./modPerplexity";
import { depthModule } from "./modDepth";
import { structureModule } from "./modStructure";
import { personalizationModule } from "./modPersonalization";
import { paraphraseModule } from "./modParaphrase";
import { styleModule } from "./modStyle";
import { modStyleStability } from "./modStyleStability";
import { modIdentityConfidence } from "./modIdentityConfidence";
import { modStyleDrift } from "./modStyleDrift";
import { questionAvoidanceModule } from "./modQuestionAvoidance";
import { orthographicPerfectionModule } from "./modOrthographicPerfection";
import { structuralRichnessModule } from "./modStructuralRichness";
import { structuralUniformityModule } from "./modStructuralUniformity";
import { modDegeneration } from "./modDegeneration";
import { modRetrievalComposition } from "./modRetrievalComposition";
import { punctuationRhythmModule } from "./modPunctuationRhythm";
import { syntaxPreferenceModule } from "./modSyntaxPreference";
import { clauseStructureModule } from "./modClauseStructure";

/**
 * Registre ordonné des modules d'analyse.
 * L'ordre n'a pas d'importance pour le score composite,
 * mais il détermine l'ordre d'exécution.
 */
export const analysisModules: AnalysisModule[] = [
  clauseRotationModule,
  sentenceVariationModule,
  lexicalRichnessModule,
  repetitionModule,
  paragraphBalanceModule,
  transitionDensityModule,
  entropyModule,
  compressionRatioModule,
  zipfModule,
  passiveVoiceModule,
  perfectionModule,
  voiceModule,
  perplexityModule,
  depthModule,
  structureModule,
  personalizationModule,
  paraphraseModule,
  styleModule,
  modStyleStability,
  modIdentityConfidence,
  modStyleDrift,
  questionAvoidanceModule,
  orthographicPerfectionModule,
  structuralRichnessModule,  // observation-only (weight=0)
  structuralUniformityModule, // observation-only (weight=0)
  modDegeneration,            // observation-only - skill-2.md Feature 5
  modRetrievalComposition,    // observation-only - skill-2.md Feature 7
  punctuationRhythmModule,    // PLI observation-only (weight=0)
  syntaxPreferenceModule,      // PLI observation-only (weight=0)
  clauseStructureModule,       // PLI observation-only (weight=0)
];

/**
 * Exécute un module par son id et retourne son résultat.
 * Retourne null si le module n'est pas trouvé.
 */
export function runModule(
  id: string,
  text: string,
  ctx: AnalysisContext,
): AnalysisModuleResult | null {
  const mod = analysisModules.find((m) => m.id === id);
  if (!mod) return null;
  return mod.execute(text, ctx);
}

/**
 * Exécute tous les modules enregistrés — ou le sous-ensemble `ids` si fourni.
 * Retourne les scores, les data par module et le total pondéré par le poids
 * statique de chaque module. NB : le score composite PRODUCTION (analyzeText)
 * utilise les poids du LIC (knowledge.compositeWeights), pas `weightedSum`.
 */
export function runAllModules(
  text: string,
  ctx: AnalysisContext,
  ids?: readonly string[],
): {
  scores: Map<string, number>;
  data: Map<string, Record<string, number | string | boolean> | undefined>;
  weightedSum: number;
} {
  const mods = ids ? analysisModules.filter((m) => ids.includes(m.id)) : analysisModules;
  const scores = new Map<string, number>();
  const data = new Map<string, Record<string, number | string | boolean> | undefined>();
  let weightedSum = 0;

  for (const mod of mods) {
    const result = mod.execute(text, ctx);
    scores.set(mod.id, result.score);
    data.set(mod.id, result.data);
    weightedSum += result.score * mod.weight;
  }

  return { scores, data, weightedSum };
}