/**
 * QAF-1-F — Configuration Stryker pour le mutation testing.
 *
 * Cible : les 20 modules LIC (src/lib/mod*.ts)
 * Objectif : mutation score > 70% sur les modules à seuils
 *
 * Run : npx stryker run --configFile stryker.config.mjs
 */
export default {
  mutator: {
    excludedMutations: [
      'StringLiteral',
      'ArrayLiteral',
      'ObjectLiteral',
      'BooleanLiteral',
    ],
  },
  testRunner: {
    name: 'vitest',
  },
  coverageAnalysis: 'perTest',
  mutate: [
    'src/lib/modSentenceVariation.ts',
    'src/lib/modLexicalRichness.ts',
    'src/lib/modRepetition.ts',
    'src/lib/modParagraphBalance.ts',
    'src/lib/modTransitionDensity.ts',
    'src/lib/modEntropy.ts',
    'src/lib/modCompressionRatio.ts',
    'src/lib/modZipf.ts',
    'src/lib/modPassiveVoice.ts',
    'src/lib/modPerfection.ts',
    'src/lib/modVoice.ts',
    'src/lib/modPerplexity.ts',
    'src/lib/modDepth.ts',
    'src/lib/modStructure.ts',
    'src/lib/modPersonalization.ts',
    'src/lib/modParaphrase.ts',
    'src/lib/modStyle.ts',
    'src/lib/modStyleStability.ts',
    'src/lib/utils.ts',
  ],
  thresholds: {
    high: 80,
    low: 60,
    break: 50,
  },
  reporters: ['html', 'clear-text', 'progress'],
  tempDirName: '.stryker-tmp',
  cleanTempDir: true,
  timeoutMS: 60000,
  timeoutFactor: 2,
};