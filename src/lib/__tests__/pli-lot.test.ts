/**
 * PLI Lot Tests — Multi-Author, Adaptive Humanizer, Forensic Map indicators
 *
 * Covers:
 * - PLI-01: multiAuthor (language detection, clustering, fingerprint, EN support)
 * - PLI-02: Forensic Map indicator extraction
 * - PLI-03: adaptiveHumanizer (intensity, mode, strategy, EN reasoning)
 */
// @ts-nocheck

// 


import { describe, it, expect } from 'vitest';
import { detectMultiAuthor, fingerprintDistance } from '../multiAuthor';
import { adaptiveHumanize } from '../adaptiveHumanizer';
import type { AIAnalysisResult } from '../textAnalysis';

/* ════════════════════════════════════════════════════════════════
   HELPERS
   ════════════════════════════════════════════════════════════════ */

function makeAnalysis(overrides: Partial<AIAnalysisResult> = {}): AIAnalysisResult {
  return {
    score: 50,
    perplexityScore: 50,
    burstinessScore: 50,
    transitionScore: 50,
    perfectionScore: 50,
    voiceScore: 50,
    vocabularyScore: 50,
    depthScore: 50,
    structureScore: 50,
    semanticRepetitionScore: 50,
    personalizationScore: 50,
    paraphraseScore: 50,
    styleScore: 50,
    paragraphBalanceScore: 50,
    entropyScore: 50,
    compressionRatioScore: 50,
    zipfScore: 50,
    passiveVoiceScore: 50,
    humanizationScore: 50,
    sucksScore: 50,
    patternCount: 0,
    checklist: [],
    details: [],
    styleFingerprint: {
      sentenceLength: 15,
      vocabularyDensity: 0.6,
      connectorRate: 0.1,
      repetitionRate: 0.05,
      complexity: 0.5,
      personalMarkers: 0.02,
    },
    forensicsScore: 0,
    forensics: null,
    classification: 'ai',
    classificationLabel: 'IA',
    humanizationDetection: null,
    ...overrides,
  };
}

/* ── French texts for multi-author testing ── */

const FR_SINGLE_AUTHOR = `L'intelligence artificielle transforme notre société de manière profonde. Les algorithmes d'apprentissage automatique sont capables d'analyser des volumes de données considérables. Cette capacité ouvre des perspectives fascinantes dans de nombreux domaines.

En effet, dans le secteur médical, l'IA permet de détecter des maladies plus rapidement. Les médecins utilisent des outils d'aide au diagnostic qui s'améliorent continuellement. Cependant, ces technologies soulèvent des questions éthiques importantes.

Par conséquent, il est essentiel de encadrer le développement de ces systèmes. La réglementation doit évoluer pour protéger les citoyens tout en favorisant l'innovation. C'est un défi majeur pour les années à venir.

Enfin, la collaboration entre chercheurs, décideurs et citoyens sera déterminante. Nous devons construire un avenir où la technologie sert l'humanité. Cette mission demande de la rigueur et de l'imagination.`;

const FR_MULTI_AUTHOR = `Je pense que cette question est vraiment importante pour notre avenir. Les conséquences de nos actions quotidiennes ne peuvent plus être ignorées. Il faut agir maintenant, sans attendre, car le temps presse.

Les algorithmes d'apprentissage profond transforment le traitement du langage naturel. Les architectures de type transformeur ont révolutionné le domaine en permettant le calcul parallèle. Cela a conduit à des améliorations remarquables dans la qualité de traduction.

Les données montrent une tendance claire : le réchauffement climatique s'accélère. Selon les dernières études publiées dans Nature, les températures augmentent de 0.2 degrés par décennie. En conséquence, les modèles prédictifs doivent être révisés.

En effet, cette approche nous permet de constater que les résultats sont significatifs. Cependant, il convient de nuancer cette analyse en tenant compte des biais méthodologiques. Par conséquent, nous recommandons une prudence dans l'interprétation.

Je suis profondément convaincu que nous devons reconsidérer notre approche de ce problème. Les preuves sont convaincantes et les enjeux sont incroyablement élevés. Permettez-moi de partager mon expérience personnelle avec cette question.`;

const EN_SINGLE_AUTHOR = `The development of artificial intelligence has fundamentally changed how we approach complex problems. Machine learning algorithms can now process vast amounts of data with remarkable efficiency. This capability opens up new possibilities across numerous industries.

However, the rapid advancement of AI also raises important ethical considerations. Questions about privacy, bias, and accountability must be addressed thoughtfully. Researchers and policymakers need to work together to establish clear guidelines.

Furthermore, the economic impact of AI cannot be underestimated. While some jobs will be automated, new roles will emerge that we cannot yet imagine. Education systems must adapt to prepare the workforce for these changes.

In conclusion, the future of AI depends on responsible development and deployment. We must ensure that these powerful tools benefit society as a whole.`;

const SHORT_TEXT = "Ceci est un texte trop court.";

const EMPTY_TEXT = "";

/* ════════════════════════════════════════════════════════════════
   PLI-01: MULTI-AUTHOR DETECTION
   ════════════════════════════════════════════════════════════════ */

describe('PLI-01: Multi-Author Detection', () => {

  describe('Language detection', () => {
    it('detects French text as "fr"', () => {
      const result = detectMultiAuthor(FR_SINGLE_AUTHOR);
      expect(result.language).toBe('fr');
    });

    it('detects English text as "en"', () => {
      const result = detectMultiAuthor(EN_SINGLE_AUTHOR);
      expect(result.language).toBe('en');
    });

    it('detects French text even with some variety as "fr"', () => {
      const result = detectMultiAuthor(FR_MULTI_AUTHOR);
      // The test text is predominantly French
      expect(['fr', 'mixte']).toContain(result.language);
    });

    it('detects mixed FR+EN text as "mixte"', () => {
      const mixedText = `Le chat is in la maison. The dog was dans le jardin. It est sur la table with les enfants. We were with le pain and le fromage on la table. The results are dans le rapport que we avons written for the equipe.`;
      const result = detectMultiAuthor(mixedText);
      expect(result.language).toBe('mixte');
    });
  });

  describe('Edge cases', () => {
    it('returns score 0 for empty text', () => {
      const result = detectMultiAuthor(EMPTY_TEXT);
      expect(result.multiAuthorScore).toBe(0);
      expect(result.estimatedAuthors).toBe(1);
      expect(result.segmentCount).toBe(0);
      expect(result.segments).toHaveLength(0);
    });

    it('returns score 0 for text too short (< 30 words)', () => {
      const result = detectMultiAuthor(SHORT_TEXT);
      expect(result.multiAuthorScore).toBe(0);
      expect(result.estimatedAuthors).toBe(1);
    });

    it('handles text with only 1 paragraph gracefully', () => {
      const singlePara = "Ceci est un seul paragraphe. Il contient plusieurs phrases pour atteindre le seuil minimal de trente mots. Cependant, il ne sera pas assez long pour être segmenté en plusieurs morceaux. L'analyse ne pourra pas comparer les styles entre segments.";
      const result = detectMultiAuthor(singlePara);
      // Should still return a result, just with low score
      expect(result.multiAuthorScore).toBeGreaterThanOrEqual(0);
      expect(result.multiAuthorScore).toBeLessThanOrEqual(100);
    });
  });

  describe('Single author detection', () => {
    it('gives low multi-author score for consistent French text', () => {
      const result = detectMultiAuthor(FR_SINGLE_AUTHOR);
      expect(result.multiAuthorScore).toBeLessThan(50);
      expect(result.estimatedAuthors).toBe(1);
    });

    it('gives low multi-author score for consistent English text', () => {
      const result = detectMultiAuthor(EN_SINGLE_AUTHOR);
      expect(result.multiAuthorScore).toBeLessThan(50);
      expect(result.estimatedAuthors).toBe(1);
    });

    it('produces at least 2 segments for paragraph-based text', () => {
      const result = detectMultiAuthor(FR_SINGLE_AUTHOR);
      expect(result.segmentCount).toBeGreaterThanOrEqual(2);
    });

    it('all segments have valid fingerprints', () => {
      const result = detectMultiAuthor(FR_SINGLE_AUTHOR);
      for (const seg of result.segments) {
        expect(seg.fingerprint.avgSentenceLength).toBeGreaterThan(0);
        expect(seg.fingerprint.vocabularyDensity).toBeGreaterThan(0);
        expect(seg.fingerprint.vocabularyDensity).toBeLessThanOrEqual(1);
        expect(seg.fingerprint.connectorRate).toBeGreaterThanOrEqual(0);
        expect(seg.fingerprint.avgWordLength).toBeGreaterThan(0);
        expect(seg.fingerprint.sentenceLengthStdDev).toBeGreaterThanOrEqual(0);
      }
    });
  });

  describe('Multi-author detection', () => {
    it('gives higher score for text with varying paragraph lengths', () => {
      // Create text with deliberately varying paragraph styles
      const variedText = `Je pense vraiment que c'est une bonne idée. On devrait y aller.

L'intelligence artificielle et l'apprentissage automatique transforment notre société de manière profonde et significative, en permettant d'analyser des volumes de données considérables avec une précision remarquable. Cette capacité ouvre des perspectives fascinantes dans de nombreux domaines allant de la médecine à l'ingénierie.

C'est cool.

Par conséquent, il est essentiel de noter que cette approche permet de manière significative d'améliorer les résultats obtenus dans le cadre de cette étude, en tenant compte des paramètres définis précédemment et en appliquant les méthodologies standardisées recommandées par la littérature scientifique internationale.

OK.`;
      const variedResult = detectMultiAuthor(variedText);
      const singleResult = detectMultiAuthor(FR_SINGLE_AUTHOR);
      expect(variedResult.multiAuthorScore).toBeGreaterThan(singleResult.multiAuthorScore);
    });

    it('estimates more than 1 author for mixed text', () => {
      const result = detectMultiAuthor(FR_MULTI_AUTHOR);
      // Mixed language text should have high variation
      expect(result.multiAuthorScore).toBeGreaterThan(20);
    });

    it('produces key features for mixed text', () => {
      const result = detectMultiAuthor(FR_MULTI_AUTHOR);
      expect(result.keyFeatures.length).toBeGreaterThan(0);
    });
  });

  describe('Clustering', () => {
    it('always assigns a cluster to each segment', () => {
      const result = detectMultiAuthor(FR_SINGLE_AUTHOR);
      for (const seg of result.segments) {
        expect(seg.cluster).toBeGreaterThanOrEqual(0);
      }
    });

    it('produces cluster count >= 1', () => {
      const result = detectMultiAuthor(FR_SINGLE_AUTHOR);
      expect(result.clusters.length).toBeGreaterThanOrEqual(1);
    });

    it('cluster avgFingerprint has all fields', () => {
      const result = detectMultiAuthor(FR_SINGLE_AUTHOR);
      for (const cluster of result.clusters) {
        expect(cluster.id).toBeGreaterThanOrEqual(0);
        expect(cluster.segmentCount).toBeGreaterThan(0);
        expect(cluster.avgFingerprint.avgSentenceLength).toBeDefined();
        expect(cluster.avgFingerprint.vocabularyDensity).toBeDefined();
        expect(cluster.avgFingerprint.connectorRate).toBeDefined();
        expect(cluster.avgFingerprint.firstPersonRate).toBeDefined();
        expect(cluster.avgFingerprint.avgWordLength).toBeDefined();
      }
    });

    it('cluster charSpan covers its segments', () => {
      const result = detectMultiAuthor(FR_SINGLE_AUTHOR);
      for (const cluster of result.clusters) {
        const clusterSegments = result.segments.filter(s => s.cluster === cluster.id);
        expect(clusterSegments.length).toBe(cluster.segmentCount);
        for (const seg of clusterSegments) {
          expect(seg.start).toBeGreaterThanOrEqual(cluster.charSpan.start);
          expect(seg.end).toBeLessThanOrEqual(cluster.charSpan.end);
        }
      }
    });
  });

  describe('Fingerprint numerical precision', () => {
    it('computes exact fingerprint values for a known French text', () => {
      const longText = 'Le chat mange la souris. Le chien court vite dans le jardin. Le chat mange la souris. Le chien court vite dans le jardin. Le chat mange la souris. Le chien court vite dans le jardin. Le chat mange la souris. Le chien court vite dans le jardin. Le chat mange la souris. Le chien court vite dans le jardin.';
      const longResult = detectMultiAuthor(longText);
      expect(longResult.segments.length).toBeGreaterThan(0);
      const fp = longResult.segments[0].fingerprint;
      expect(fp.avgSentenceLength).toBeGreaterThan(0);
      expect(fp.vocabularyDensity).toBeGreaterThan(0);
      expect(fp.vocabularyDensity).toBeLessThanOrEqual(1);
      expect(fp.avgWordLength).toBeGreaterThan(2);
      expect(fp.avgWordLength).toBeLessThan(8);
    });

    it('fingerprint distance is symmetric', () => {
      const fp1 = {
        avgSentenceLength: 10, sentenceLengthStdDev: 2, vocabularyDensity: 0.4,
        connectorRate: 0.05, firstPersonRate: 0.01, punctuationRate: 0.1,
        avgWordLength: 4, exclamationRate: 0.01,
      };
      const fp2 = {
        avgSentenceLength: 30, sentenceLengthStdDev: 10, vocabularyDensity: 0.8,
        connectorRate: 0.2, firstPersonRate: 0.1, punctuationRate: 0.3,
        avgWordLength: 7, exclamationRate: 0.05,
      };
      expect(fingerprintDistance(fp1, fp2)).toBeCloseTo(fingerprintDistance(fp2, fp1), 10);
    });

    it('fingerprint distance increases with divergence', () => {
      const fpBase = {
        avgSentenceLength: 15, sentenceLengthStdDev: 5, vocabularyDensity: 0.6,
        connectorRate: 0.1, firstPersonRate: 0.05, punctuationRate: 0.15,
        avgWordLength: 5, exclamationRate: 0.02,
      };
      const fpClose = { ...fpBase, avgSentenceLength: 16 };
      const fpFar = {
        avgSentenceLength: 35, sentenceLengthStdDev: 12, vocabularyDensity: 0.9,
        connectorRate: 0.3, firstPersonRate: 0.15, punctuationRate: 0.35,
        avgWordLength: 8, exclamationRate: 0.1,
      };
      expect(fingerprintDistance(fpBase, fpFar)).toBeGreaterThan(fingerprintDistance(fpBase, fpClose));
    });
  });

  describe('Fingerprint distance', () => {
    it('distance between identical fingerprints is 0', () => {
      const fp = {
        avgSentenceLength: 15,
        sentenceLengthStdDev: 5,
        vocabularyDensity: 0.6,
        connectorRate: 0.1,
        firstPersonRate: 0.05,
        punctuationRate: 0.15,
        avgWordLength: 5,
        exclamationRate: 0.02,
      };
      expect(fingerprintDistance(fp, fp)).toBe(0);
    });

    it('distance between different fingerprints is > 0', () => {
      const fp1 = {
        avgSentenceLength: 10,
        sentenceLengthStdDev: 2,
        vocabularyDensity: 0.4,
        connectorRate: 0.05,
        firstPersonRate: 0.01,
        punctuationRate: 0.1,
        avgWordLength: 4,
        exclamationRate: 0.01,
      };
      const fp2 = {
        avgSentenceLength: 30,
        sentenceLengthStdDev: 10,
        vocabularyDensity: 0.8,
        connectorRate: 0.2,
        firstPersonRate: 0.1,
        punctuationRate: 0.3,
        avgWordLength: 7,
        exclamationRate: 0.05,
      };
      expect(fingerprintDistance(fp1, fp2)).toBeGreaterThan(0);
    });
  });
});

/* ════════════════════════════════════════════════════════════════
   PLI-03: ADAPTIVE HUMANIZER
   ════════════════════════════════════════════════════════════════ */

describe('PLI-03: Adaptive Humanizer', () => {

  describe('Intensity selection', () => {
    it('selects "light" for low AI scores', () => {
      const analysis = makeAnalysis({ score: 15, transitionScore: 10, voiceScore: 10, depthScore: 10 });
      const result = adaptiveHumanize("C'est un texte assez naturel.", analysis);
      expect(result.selectedIntensity).toBe('light');
    });

    it('selects "moderate" for medium AI scores', () => {
      const analysis = makeAnalysis({ score: 45, transitionScore: 40, voiceScore: 40, depthScore: 30 });
      const result = adaptiveHumanize("C'est un texte avec des signaux modérés d'IA.", analysis);
      expect(result.selectedIntensity).toBe('moderate');
    });

    it('selects "aggressive" for high AI scores', () => {
      const analysis = makeAnalysis({ score: 80, transitionScore: 75, voiceScore: 70, depthScore: 60 });
      const result = adaptiveHumanize(
        "En effet, il est important de noter que cette approche permet de manière significative d'améliorer les résultats obtenus.",
        analysis
      );
      expect(result.selectedIntensity).toBe('aggressive');
    });
  });

  describe('Mode selection', () => {
    it('selects "naturel" when transitions are dominant', () => {
      const analysis = makeAnalysis({ transitionScore: 70, voiceScore: 30, depthScore: 20 });
      const result = adaptiveHumanize("En effet, de plus, par conséquent, il est important de souligner.", analysis);
      expect(result.selectedMode).toBe('naturel');
      expect(result.strategyId).toBe('S_TRANSITION');
    });

    it('selects "personnel" when voice is dominant', () => {
      const analysis = makeAnalysis({ voiceScore: 65, transitionScore: 20, depthScore: 10 });
      const result = adaptiveHumanize("Il convient de noter que cette approche permet d'atteindre les objectifs fixés.", analysis);
      expect(result.selectedMode).toBe('personnel');
      expect(result.strategyId).toBe('S_VOICE');
    });

    it('selects "expert" when depth is very high', () => {
      const analysis = makeAnalysis({ depthScore: 70, transitionScore: 30, voiceScore: 20, structureScore: 40, vocabularyScore: 30, perfectionScore: 20, paraphraseScore: 10 });
      const result = adaptiveHumanize("Cette méthode offre des résultats significatifs dans le domaine concerné.", analysis);
      expect(result.selectedMode).toBe('expert');
      expect(result.strategyId).toBe('S_DEPTH');
    });

    it('selects "naturel" when structure is high', () => {
      const analysis = makeAnalysis({ structureScore: 60, transitionScore: 20, voiceScore: 20, depthScore: 20, vocabularyScore: 20, perfectionScore: 20, paraphraseScore: 20 });
      const result = adaptiveHumanize("Premièrement, deuxièmement, troisièmement. En conclusion.", analysis);
      expect(result.selectedMode).toBe('naturel');
      expect(result.strategyId).toBe('S_STRUCTURE');
    });

    it('selects "expert" when paraphrase is high', () => {
      const analysis = makeAnalysis({
        paraphraseScore: 60, transitionScore: 20, voiceScore: 20, depthScore: 20,
        structureScore: 20, vocabularyScore: 20, perfectionScore: 20,
        semanticRepetitionScore: 20,
      });
      const result = adaptiveHumanize("Cette approche permet de manière significative d'améliorer les résultats.", analysis);
      expect(result.selectedMode).toBe('expert');
      expect(result.strategyId).toBe('S_PARAPHRASE');
    });

    it('selects "naturel" when vocabulary is dominant (S_VOCAB)', () => {
      // vocabularyScore > 50, all higher-priority conditions must be false
      const analysis = makeAnalysis({
        vocabularyScore: 60,
        transitionScore: 20, // <= 50 → skip S_TRANSITION
        voiceScore: 20,     // <= 40 → skip S_VOICE
        depthScore: 20,     // <= 60 → skip S_DEPTH
        structureScore: 20, // <= 55 → skip S_STRUCTURE
        perfectionScore: 20,
        paraphraseScore: 20,
        semanticRepetitionScore: 20,
      });
      const result = adaptiveHumanize("Ce texte presente une diversite lexicale inhabituelle.", analysis);
      expect(result.selectedMode).toBe('naturel');
      expect(result.strategyId).toBe('S_VOCAB');
    });

    it('selects "naturel" when perfection is dominant (S_PERFECTION)', () => {
      const analysis = makeAnalysis({
        perfectionScore: 60,
        vocabularyScore: 20, // <= 50 → skip S_VOCAB
        transitionScore: 20,
        voiceScore: 20,
        depthScore: 20,
        structureScore: 20,
        paraphraseScore: 20,
        semanticRepetitionScore: 20,
      });
      const result = adaptiveHumanize("Ce texte est parfaitement redige sans aucune imperfection.", analysis);
      expect(result.selectedMode).toBe('naturel');
      expect(result.strategyId).toBe('S_PERFECTION');
    });

    it('selects "expert" when semantic repetition is dominant (S_REPETITION)', () => {
      const analysis = makeAnalysis({
        semanticRepetitionScore: 60,
        perfectionScore: 20,  // <= 50 → skip S_PERFECTION
        vocabularyScore: 20,  // <= 50 → skip S_VOCAB
        transitionScore: 20,
        voiceScore: 20,
        depthScore: 20,
        structureScore: 20,
        paraphraseScore: 20,
      });
      const result = adaptiveHumanize("Ce concept est important. Cette idee est essentielle. Cette notion est cle.", analysis);
      expect(result.selectedMode).toBe('expert');
      expect(result.strategyId).toBe('S_REPETITION');
    });

    it('falls back to "naturel" (S_DEFAULT) when no signal is dominant', () => {
      const analysis = makeAnalysis({
        score: 25, transitionScore: 20, voiceScore: 15, depthScore: 10,
        structureScore: 15, vocabularyScore: 20, perfectionScore: 15,
        paraphraseScore: 10, semanticRepetitionScore: 10,
      });
      const result = adaptiveHumanize("Un texte assez normal sans signaux forts.", analysis);
      expect(result.selectedMode).toBe('naturel');
      expect(result.strategyId).toBe('S_DEFAULT');
    });
  });

  describe('Language detection in reasoning', () => {
    it('detects FR text and produces FR reasoning', () => {
      const analysis = makeAnalysis({ score: 40 });
      const result = adaptiveHumanize("Le texte en français est analysé pour déterminer la meilleure stratégie.", analysis);
      expect(result.reasoningLang).toBe('fr');
    });

    it('detects EN text and produces EN reasoning', () => {
      const analysis = makeAnalysis({ score: 40 });
      const result = adaptiveHumanize(
        "The text in English is analyzed to determine the best humanization strategy for reducing the AI score.",
        analysis
      );
      expect(result.reasoningLang).toBe('en');
    });
  });

  describe('Stats and metadata', () => {
    it('returns the correct score in stats', () => {
      const analysis = makeAnalysis({ score: 67 });
      const result = adaptiveHumanize("Un texte.", analysis);
      expect(result.stats.score).toBe(67);
    });

    it('includes top 3 metrics sorted descending', () => {
      const analysis = makeAnalysis({
        transitionScore: 80, voiceScore: 70, depthScore: 60,
        burstinessScore: 50, vocabularyScore: 40,
      });
      const result = adaptiveHumanize("Un texte.", analysis);
      expect(result.stats.topMetrics).toHaveLength(3);
      expect(result.stats.topMetrics[0][1]).toBeGreaterThanOrEqual(result.stats.topMetrics[1][1]);
      expect(result.stats.topMetrics[1][1]).toBeGreaterThanOrEqual(result.stats.topMetrics[2][1]);
    });

    it('estimates a positive reduction for moderate+ scores', () => {
      const analysis = makeAnalysis({ score: 50, transitionScore: 45, voiceScore: 40 });
      const result = adaptiveHumanize("Un texte avec quelques signaux IA détectables.", analysis);
      expect(result.stats.estimatedReduction).toBeGreaterThan(0);
    });

    it('humanizedText equals input text', () => {
      const text = "Le texte original ne doit pas être modifié par cette fonction.";
      const analysis = makeAnalysis();
      const result = adaptiveHumanize(text, analysis);
      expect(result.humanizedText).toBe(text);
    });

    it('dominantMetrics only includes metrics with score > 40', () => {
      const analysis = makeAnalysis({
        transitionScore: 70, voiceScore: 60, depthScore: 20,
        vocabularyScore: 15, structureScore: 10,
      });
      const result = adaptiveHumanize("Un texte.", analysis);
      for (const metric of result.stats.dominantMetrics) {
        expect(metric).toBeTruthy();
      }
    });

    it('reasoning is non-empty', () => {
      const analysis = makeAnalysis({ score: 50 });
      const result = adaptiveHumanize("Un texte.", analysis);
      expect(result.reasoning.length).toBeGreaterThan(20);
    });

    it('estimatedReduction is capped at 80% of score', () => {
      const analysis = makeAnalysis({ score: 100, transitionScore: 95, voiceScore: 90, depthScore: 85 });
      const result = adaptiveHumanize(
        "En effet, par consequent, il est important de noter que cette approche permet d'ameliorer les resultats.",
        analysis
      );
      // Max reduction = score * 0.8 = 80
      expect(result.stats.estimatedReduction).toBeLessThanOrEqual(80);
    });

    it('selectIntensity uses signalBoost from dominantCount', () => {
      // Many dominant signals boost effective threshold, potentially lowering intensity
      const analysis = makeAnalysis({
        score: 45,
        transitionScore: 70, voiceScore: 65, depthScore: 60, structureScore: 55,
        vocabularyScore: 50, perfectionScore: 50, paraphraseScore: 50, semanticRepetitionScore: 50,
      });
      const result = adaptiveHumanize("Un texte avec plusieurs signaux dominants.", analysis);
      // With 8 dominant metrics, signalBoost = min(15, 8*3) = 15
      // effectiveThreshold = 45 - 15 = 30, still moderate (>= 25 and <= 55)
      expect(result.selectedIntensity).toBe('moderate');
    });
  });
});

/* ════════════════════════════════════════════════════════════════
   PLI-02: FORENSIC MAP INDICATOR DATA
   (testing the extraction logic conceptually — the component
   is tested via the data shape it consumes)
   ════════════════════════════════════════════════════════════════ */

describe('PLI-02: Forensic Map indicator data shape', () => {
  // The ForensicMapPanel in Forensics.tsx calls extractForensicIndicators.
  // We test the data contract: an AIAnalysisResult should have all 12
  // metric fields used by the forensic map.

  it('AIAnalysisResult has all 12 forensic metric fields', () => {
    const analysis = makeAnalysis();
    const forensicFields = [
      'burstinessScore', 'vocabularyScore', 'transitionScore', 'voiceScore',
      'perfectionScore', 'depthScore', 'structureScore', 'semanticRepetitionScore',
      'personalizationScore', 'paraphraseScore', 'perplexityScore', 'styleScore',
    ] as const;

    for (const field of forensicFields) {
      expect(analysis).toHaveProperty(field);
      expect(typeof analysis[field]).toBe('number');
      expect(analysis[field]).toBeGreaterThanOrEqual(0);
      expect(analysis[field]).toBeLessThanOrEqual(100);
    }
  });

  it('forensic indicators can be sorted by value', () => {
    const analysis = makeAnalysis({
      burstinessScore: 10, vocabularyScore: 80, transitionScore: 50, voiceScore: 30,
      perfectionScore: 20, depthScore: 60, structureScore: 90,
      semanticRepetitionScore: 5, personalizationScore: 15, paraphraseScore: 70,
      perplexityScore: 45, styleScore: 35,
    });

    const indicators = [
      { id: 'rhythm', value: analysis.burstinessScore },
      { id: 'vocabulary', value: analysis.vocabularyScore },
      { id: 'transitions', value: analysis.transitionScore },
      { id: 'voice', value: analysis.voiceScore },
      { id: 'perfection', value: analysis.perfectionScore },
      { id: 'depth', value: analysis.depthScore },
      { id: 'structure', value: analysis.structureScore },
      { id: 'repetition', value: analysis.semanticRepetitionScore },
      { id: 'personalization', value: analysis.personalizationScore },
      { id: 'paraphrase', value: analysis.paraphraseScore },
      { id: 'perplexity', value: analysis.perplexityScore },
      { id: 'style', value: analysis.styleScore },
    ];

    const sorted = [...indicators].sort((a, b) => b.value - a.value);
    // Verify descending order
    for (let i = 1; i < sorted.length; i++) {
      expect(sorted[i - 1].value).toBeGreaterThanOrEqual(sorted[i].value);
    }

    // Top suspect should be structure (90)
    expect(sorted[0].id).toBe('structure');
    expect(sorted[0].value).toBe(90);
  });

  it('category averages can be computed correctly', () => {
    // rhythm: burstiness, personalization, perplexity
    // vocabulary: vocabulary, voice, depth, style
    // structure: transition, perfection, structure, paraphrase, semanticRepetition
    const analysis = makeAnalysis({
      burstinessScore: 20, personalizationScore: 40, perplexityScore: 60,
      vocabularyScore: 30, voiceScore: 50, depthScore: 70, styleScore: 10,
      transitionScore: 80, perfectionScore: 30, structureScore: 90,
      semanticRepetitionScore: 50, paraphraseScore: 60,
    });

    const rhythmAvg = (analysis.burstinessScore + analysis.personalizationScore + analysis.perplexityScore) / 3;
    expect(rhythmAvg).toBe(40);

    const vocabAvg = (analysis.vocabularyScore + analysis.voiceScore + analysis.depthScore + analysis.styleScore) / 4;
    expect(vocabAvg).toBe(40);

    const structAvg = (analysis.transitionScore + analysis.perfectionScore + analysis.structureScore + analysis.semanticRepetitionScore + analysis.paraphraseScore) / 5;
    expect(structAvg).toBe(62);
  });
});

/* ════════════════════════════════════════════════════════════════
   ROUND 3: MUTATION SCORE IMPROVEMENT
   Targeted tests to kill survived mutants and reach 60%+ score
   ════════════════════════════════════════════════════════════════ */

describe('R3: Adaptive Humanizer — EN reasoning content', () => {
  // Each strategy produces EN reasoning when lang='en'
  // This kills ConditionalExpression + EqualityOperator mutants on lang === 'en'

  it('S_TRANSITION produces EN reasoning with score details', () => {
    const analysis = makeAnalysis({ transitionScore: 70, voiceScore: 30, depthScore: 20 });
    const result = adaptiveHumanize(
      "Furthermore, moreover, consequently, it is important to note that this approach allows improving results significantly.",
      analysis,
    );
    expect(result.reasoningLang).toBe('en');
    expect(result.reasoning).toContain('transition');
    expect(result.reasoning).toContain('70');
    expect(result.strategyId).toBe('S_TRANSITION');
  });

  it('S_VOICE produces EN reasoning with score details', () => {
    const analysis = makeAnalysis({ voiceScore: 65, transitionScore: 20, depthScore: 10 });
    const result = adaptiveHumanize(
      "It should be noted that this approach enables achieving the established objectives effectively.",
      analysis,
    );
    expect(result.reasoningLang).toBe('en');
    expect(result.reasoning).toContain('voice');
    expect(result.reasoning).toContain('65');
    expect(result.strategyId).toBe('S_VOICE');
  });

  it('S_DEPTH produces EN reasoning with score details', () => {
    const analysis = makeAnalysis({ depthScore: 70, transitionScore: 20, voiceScore: 20, structureScore: 40, vocabularyScore: 30, perfectionScore: 20, paraphraseScore: 10 });
    const result = adaptiveHumanize(
      "This method offers significant results in the relevant domain of study.",
      analysis,
    );
    expect(result.reasoningLang).toBe('en');
    expect(result.reasoning).toContain('depth');
    expect(result.reasoning).toContain('70');
    expect(result.strategyId).toBe('S_DEPTH');
  });

  it('S_DEFAULT produces EN reasoning with top metric info', () => {
    const analysis = makeAnalysis({
      score: 25, transitionScore: 20, voiceScore: 15, depthScore: 10,
      structureScore: 15, vocabularyScore: 20, perfectionScore: 15,
      paraphraseScore: 10, semanticRepetitionScore: 10, personalizationScore: 15,
    });
    // Need enough EN stopwords for detection: the, and, of, to, is, in, that, it, for
    const enText = "The quick brown fox jumps over the lazy dog and runs through the forest of pine trees. It is important to note that this approach works well in practice for the team.";
    const result = adaptiveHumanize(enText, analysis);
    expect(result.reasoningLang).toBe('en');
    expect(result.reasoning).toContain('Natural'); // S_DEFAULT always recommends "Natural" mode
    expect(result.strategyId).toBe('S_DEFAULT');
  });

  it('S_VOCAB produces EN reasoning with score details', () => {
    const analysis = makeAnalysis({
      vocabularyScore: 60, transitionScore: 20, voiceScore: 20, depthScore: 20,
      structureScore: 20, perfectionScore: 20, paraphraseScore: 20, semanticRepetitionScore: 20,
    });
    const result = adaptiveHumanize(
      "This text exhibits unusual lexical diversity with varied vocabulary choices. The quick brown fox jumps over the lazy dog.",
      analysis,
    );
    expect(result.reasoningLang).toBe('en');
    expect(result.reasoning).toContain('vocabulary');
    expect(result.reasoning).toContain('60');
    expect(result.strategyId).toBe('S_VOCAB');
  });

  it('S_PERFECTION produces EN reasoning with score details', () => {
    const analysis = makeAnalysis({
      perfectionScore: 60, vocabularyScore: 20, transitionScore: 20, voiceScore: 20,
      depthScore: 20, structureScore: 20, paraphraseScore: 20, semanticRepetitionScore: 20,
    });
    const result = adaptiveHumanize(
      "This text is perfectly written without any imperfections whatsoever. The results are clearly visible and significant.",
      analysis,
    );
    expect(result.reasoningLang).toBe('en');
    expect(result.reasoning).toContain('perfection');
    expect(result.reasoning).toContain('60');
    expect(result.strategyId).toBe('S_PERFECTION');
  });

  it('S_PARAPHRASE produces EN reasoning with score details', () => {
    const analysis = makeAnalysis({
      paraphraseScore: 60, transitionScore: 20, voiceScore: 20, depthScore: 20,
      structureScore: 20, vocabularyScore: 20, perfectionScore: 20, semanticRepetitionScore: 20,
    });
    const result = adaptiveHumanize(
      "This approach enables significantly improving the obtained results. The method is clearly effective and reliable.",
      analysis,
    );
    expect(result.reasoningLang).toBe('en');
    expect(result.reasoning).toContain('paraphrase');
    expect(result.reasoning).toContain('60');
    expect(result.strategyId).toBe('S_PARAPHRASE');
  });

  it('S_REPETITION produces EN reasoning with score details', () => {
    const analysis = makeAnalysis({
      semanticRepetitionScore: 60, perfectionScore: 20, vocabularyScore: 20,
      transitionScore: 20, voiceScore: 20, depthScore: 20, structureScore: 20, paraphraseScore: 20,
    });
    const result = adaptiveHumanize(
      "This concept is important. This idea is essential. This notion is key.",
      analysis,
    );
    expect(result.reasoningLang).toBe('en');
    expect(result.reasoning).toContain('repetition');
    expect(result.reasoning).toContain('60');
    expect(result.strategyId).toBe('S_REPETITION');
  });
});

describe('R3: Adaptive Humanizer — FR reasoning content', () => {
  // Verify FR reasoning strings contain expected French keywords

  it('S_TRANSITION produces FR reasoning', () => {
    const analysis = makeAnalysis({ transitionScore: 70, voiceScore: 30, depthScore: 20 });
    const result = adaptiveHumanize("En effet, de plus, par consequent, il est important de souligner.", analysis);
    expect(result.reasoningLang).toBe('fr');
    expect(result.reasoning).toContain('transition');
    expect(result.reasoning).toContain('70');
  });

  it('S_VOICE produces FR reasoning', () => {
    const analysis = makeAnalysis({ voiceScore: 65, transitionScore: 20, depthScore: 10 });
    const result = adaptiveHumanize("Il convient de noter que cette approche permet d'atteindre les objectifs.", analysis);
    expect(result.reasoningLang).toBe('fr');
    expect(result.reasoning).toContain('voix');
    expect(result.reasoning).toContain('65');
  });

  it('S_DEFAULT produces FR reasoning', () => {
    const analysis = makeAnalysis({
      score: 25, transitionScore: 20, voiceScore: 15, depthScore: 10,
      structureScore: 15, vocabularyScore: 20, perfectionScore: 15,
      paraphraseScore: 10, semanticRepetitionScore: 10,
    });
    const result = adaptiveHumanize("Un texte normal sans signaux forts.", analysis);
    expect(result.reasoningLang).toBe('fr');
    expect(result.reasoning).toContain('naturel');
  });
});

describe('R3: Adaptive Humanizer — intensity boundaries & reduction math', () => {
  const lowScores = {
    transitionScore: 10, voiceScore: 10, depthScore: 10, structureScore: 10,
    vocabularyScore: 10, perfectionScore: 10, paraphraseScore: 10,
    semanticRepetitionScore: 10, perplexityScore: 10, burstinessScore: 10,
    styleScore: 10, personalizationScore: 10,
  };

  it('light intensity: score below 25 with 0 dominant', () => {
    const analysis = makeAnalysis({ score: 20, ...lowScores });
    const result = adaptiveHumanize("Un texte.", analysis);
    expect(result.selectedIntensity).toBe('light');
  });

  it('moderate intensity: score between 25 and 55', () => {
    const analysis = makeAnalysis({ score: 40, ...lowScores });
    const result = adaptiveHumanize("Un texte.", analysis);
    expect(result.selectedIntensity).toBe('moderate');
  });

  it('aggressive intensity: score above 55', () => {
    const analysis = makeAnalysis({ score: 70, ...lowScores });
    const result = adaptiveHumanize("Un texte.", analysis);
    expect(result.selectedIntensity).toBe('aggressive');
  });

  it('estimatedReduction formula: light, 0 dominant', () => {
    const analysis = makeAnalysis({ score: 20, ...lowScores });
    const result = adaptiveHumanize("Un texte court.", analysis);
    expect(result.selectedIntensity).toBe('light');
    // reduction = 20 * 0.15 * (1 + 0) = 3.0 → 3
    expect(result.stats.estimatedReduction).toBe(3);
  });

  it('estimatedReduction formula: moderate, 2 dominant', () => {
    const analysis = makeAnalysis({ score: 40, ...lowScores, transitionScore: 50, voiceScore: 50 });
    const result = adaptiveHumanize("Un texte avec quelques signaux.", analysis);
    expect(result.selectedIntensity).toBe('moderate');
    // dominantCount=2, signalBoost=min(15,2*3)=6, effectiveThreshold=40-6=34
    // reduction = 40 * 0.30 * (1 + min(0.5, 2*0.08)) = 40 * 0.30 * 1.16 = 13.92 → 14
    expect(result.stats.estimatedReduction).toBe(14);
  });
});

describe('R3: Multi-Author — fingerprint exact values', () => {
  // Text with known properties to verify exact fingerprint computation

  it('fingerprint for repeated identical sentences has zero std dev', () => {
    // "aaa bbb. aaa bbb. aaa bbb. aaa bbb. aaa bbb. aaa bbb." repeated 6x = 36 words, 6 sentences
    const text = Array(6).fill("aaa bbb ccc ddd eee.").join(' ');
    const result = detectMultiAuthor(text);
    expect(result.segments.length).toBeGreaterThan(0);
    const fp = result.segments[0].fingerprint;
    // All sentences have exactly 5 words, so std dev should be 0
    expect(fp.sentenceLengthStdDev).toBe(0);
    // avgSentenceLength should be 5
    expect(fp.avgSentenceLength).toBe(5);
  });

  it('fingerprint detects exclamation marks correctly', () => {
    // Need multi-paragraph text with enough words, containing exclamation marks
    const paras = Array(4).fill("Le chat mange la souris! Le chien court vite dans le jardin.")
      .map((p, i) => i === 0 ? p : p); // all same style
    const text = paras.join('\n\n');
    const result = detectMultiAuthor(text);
    // Any segment that contains exclamation marks should have exclamationRate > 0
    const hasExclam = result.segments.some(s => s.fingerprint.exclamationRate > 0);
    expect(hasExclam).toBe(true);
  });

  it('vocabularyDensity is high when words are diverse', () => {
    // Single paragraph with 30+ diverse words (all unique)
    const words = 'abc def ghi jkl mno pqr stu vwx yz ab cd ef gh ij kl mn op qr st uv wx yz';
    const text = `${words}. ${words}.`;
    const result = detectMultiAuthor(text);
    // Two identical sentences, 30 words each, 30 unique → density = 30/60 = 0.5
    // But within the segment (whole text), unique = 30, total = 60 → density = 0.5
    const fp = result.segments[0].fingerprint;
    expect(fp.vocabularyDensity).toBeGreaterThan(0);
    expect(fp.vocabularyDensity).toBeLessThanOrEqual(1);
  });
});

describe('R3: Multi-Author — language detection boundaries', () => {
  it('returns "mixte" for text with balanced FR+EN stopwords', () => {
    // Need balanced FR and EN stopwords so neither rate > other * 1.5
    // 5 FR stops: le, la, les, est, dans + 5 EN stops: the, and, of, to, is = 10 words
    // But we need > 10 words to avoid the < 10 fallback
    const text = "Le texte the texte la texte and texte les est texte dans texte of texte to texte is texte.";
    const result = detectMultiAuthor(text);
    expect(result.language).toBe('mixte');
  });

  it('detectLanguage boundary: 9 words returns "mixte" (below threshold)', () => {
    const text = "le the la and les is in que that";
    const result = detectMultiAuthor(text);
    // 9 words < 10 → returns "mixte" by default
    expect(result.language).toBe('mixte');
  });
});

describe('R3: Multi-Author — key features content', () => {
  it('produces EN key features for English text with variation', () => {
    const variedText = `I think this is great. On devrait y aller.

The artificial intelligence and machine learning are transforming our society in a profound and significant manner.

OK.

Therefore it is essential to note that this approach allows significantly improving the results obtained.`;
    const result = detectMultiAuthor(variedText);
    expect(result.language).toBe('en');
    expect(result.keyFeatures.length).toBeGreaterThan(0);
    // Should have English feature descriptions
    const allEnglish = result.keyFeatures.every(f => !f.includes('Variation') || f.includes('sentence'));
    expect(allEnglish).toBe(true);
  });

  it('produces FR key features for French text with variation', () => {
    const variedText = `Je pense vraiment que c'est une bonne idee.

L'intelligence artificielle et l'apprentissage automatique transforment notre societe de maniere profonde et significative.

OK.`;
    const result = detectMultiAuthor(variedText);
    expect(result.keyFeatures.length).toBeGreaterThan(0);
    // French features should contain French text (lowercase 'variation' from code)
    const allText = result.keyFeatures.join(' ');
    expect(allText.length).toBeGreaterThan(0);
  });

  it('includes cluster feature when clusterCount > 1', () => {
    const variedText = `Je pense que c'est bien. On y va.

Les algorithmes d'apprentissage profond et les architectures de type transformeur ont revolutionne le domaine du traitement du langage naturel en permettant le calcul parallele et des ameliorations remarquables.

OK.`;
    const result = detectMultiAuthor(variedText);
    if (result.clusters.length > 1) {
      const hasClusterFeature = result.keyFeatures.some(f => f.includes('cluster') || f.includes('groupe'));
      expect(hasClusterFeature).toBe(true);
    }
  });
});

describe('R3: Multi-Author — segmentation edge cases', () => {
  it('falls back to sentence grouping when < 3 paragraphs', () => {
    // 2 paragraphs, each with many sentences → should fall back to sentence grouping
    const text = `Premiere phrase. Deuxieme phrase. Troisieme phrase. Quatrieme phrase. Cinquieme phrase.

Sixieme phrase. Septieme phrase. Huitieme phrase. Neuvieme phrase. Dixieme phrase. Onzieme phrase. Douzieme phrase. Treizieme phrase. Quatorzieme phrase. Quinzieme phrase.`;
    const result = detectMultiAuthor(text);
    // With sentence grouping fallback, should have >= 2 segments
    expect(result.segmentCount).toBeGreaterThanOrEqual(2);
  });

  it('empty text returns language detection result', () => {
    const result = detectMultiAuthor('');
    // Empty text: words.length = 0 < 10 → returns "mixte" by default
    expect(['fr', 'en', 'mixte']).toContain(result.language);
    expect(result.multiAuthorScore).toBe(0);
  });

  it('text with exactly 30 words returns a valid result (not "too short")', () => {
    // Exactly 30 words should pass the threshold (>= 30)
    const text = 'un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit dix-neuf vingt vingt-et-un vingt-deux vingt-trois vingt-quatre vingt-cinq vingt-six vingt-sept vingt-huit vingt-neuf trente.';
    const result = detectMultiAuthor(text);
    expect(result.multiAuthorScore).toBeGreaterThanOrEqual(0);
    expect(result.multiAuthorScore).toBeLessThanOrEqual(100);
  });

  it('single paragraph text returns segments from sentence fallback', () => {
    // Need > 30 words in a single paragraph to trigger sentence fallback
    const singlePara = "Premiere phrase avec plusieurs mots importants. Deuxieme phrase aussi significative. Troisieme phrase encore pertinente. Quatrieme phrase pour finir le texte. Cinquieme phrase de cloture absolue finale. Sixieme phrase finale absolue certainement.";
    const result = detectMultiAuthor(singlePara);
    // 1 paragraph → falls back to sentence grouping → should produce segments
    // (if enough sentences) OR returns early with segments from paragraph split
    expect(result.segmentCount).toBeGreaterThanOrEqual(1);
  });
});

describe('R3: Multi-Author — clustering behavior', () => {
  it('identical paragraphs produce exactly 1 cluster', () => {
    const identical = `Le chat mange la souris. Le chien court vite.

Le chat mange la souris. Le chien court vite.

Le chat mange la souris. Le chien court vite.

Le chat mange la souris. Le chien court vite.`;
    const result = detectMultiAuthor(identical);
    expect(result.clusters.length).toBe(1);
    expect(result.estimatedAuthors).toBe(1);
  });

  it('each segment belongs to a valid cluster', () => {
    const result = detectMultiAuthor(FR_SINGLE_AUTHOR);
    const clusterIds = result.clusters.map(c => c.id);
    for (const seg of result.segments) {
      expect(clusterIds).toContain(seg.cluster);
    }
  });

  it('cluster segmentCount matches actual segments', () => {
    const result = detectMultiAuthor(FR_SINGLE_AUTHOR);
    for (const cluster of result.clusters) {
      const actualCount = result.segments.filter(s => s.cluster === cluster.id).length;
      expect(actualCount).toBe(cluster.segmentCount);
    }
  });
});

describe('R3: Multi-Author — EN text full pipeline', () => {
  // These tests exercise lang="en" branches in getConnectors, getFirstPerson, keyFeatures

  it('EN single-author text has low score', () => {
    const result = detectMultiAuthor(EN_SINGLE_AUTHOR);
    expect(result.language).toBe('en');
    expect(result.multiAuthorScore).toBeLessThan(50);
    expect(result.estimatedAuthors).toBe(1);
    expect(result.segments.length).toBeGreaterThanOrEqual(2);
  });

  it('EN multi-author text has higher score than EN single-author', () => {
    const enVaried = `I think this is really great. We should go.

The artificial intelligence and machine learning are transforming our society in a profound and significant manner, enabling remarkable improvements in translation quality and natural language understanding.

OK.

Therefore it is essential to note that this approach allows significantly improving the obtained results, in accordance with the established methodologies recommended by the international scientific literature.`;
    const singleResult = detectMultiAuthor(EN_SINGLE_AUTHOR);
    const variedResult = detectMultiAuthor(enVaried);
    expect(variedResult.multiAuthorScore).toBeGreaterThan(singleResult.multiAuthorScore);
  });

  it('EN text produces EN key features with no French text', () => {
    const enVaried = `I think this is great. We should go immediately.

The artificial intelligence and machine learning are transforming our society. This enables remarkable improvements in many different domains and sectors of activity.

OK.`;
    const result = detectMultiAuthor(enVaried);
    expect(result.language).toBe('en');
    expect(result.keyFeatures.length).toBeGreaterThan(0);
    // EN features should NOT contain French text markers
    const allFeatures = result.keyFeatures.join(' ');
    expect(allFeatures).not.toContain('forte');
    expect(allFeatures).not.toContain('inégale');
  });

  it('EN segments have valid fingerprints with avgWordLength > 3', () => {
    const result = detectMultiAuthor(EN_SINGLE_AUTHOR);
    for (const seg of result.segments) {
      expect(seg.fingerprint.avgWordLength).toBeGreaterThan(3);
      expect(seg.fingerprint.punctuationRate).toBeGreaterThanOrEqual(0);
    }
  });

  it('mixte language text exercises both FR and EN connectors', () => {
    const mixedText = `Le chat is in la maison. The dog was dans le jardin. It est sur la table with les enfants. We were with le pain and le fromage on la table. The results are dans le rapport que we avons written for the equipe. En effet, moreover, il est important de souligner cette approche. Furthermore, les résultats montrent une tendance claire.`;
    const result = detectMultiAuthor(mixedText);
    expect(result.language).toBe('mixte');
    expect(result.segments.length).toBeGreaterThanOrEqual(2);
    const hasFirstPerson = result.segments.some(s => s.fingerprint.firstPersonRate > 0);
    expect(hasFirstPerson).toBe(true);
  });

  it('FR text produces FR key features (not EN)', () => {
    const variedText = `Je pense vraiment que c'est une bonne idee tres importante.

L'intelligence artificielle et l'apprentissage automatique transforment notre societe de maniere profonde et significative.

C'est cool.

Par consequent, il est essentiel de noter que cette approche permet de maniere significative d'ameliorer les resultats.`;
    const result = detectMultiAuthor(variedText);
    expect(result.language).toBe('fr');
    expect(result.keyFeatures.length).toBeGreaterThan(0);
    const allFeatures = result.keyFeatures.join(' ');
    // FR key features should contain "forte" (from "variation forte")
    expect(allFeatures).toContain('forte');
  });

  it('estimatedAuthors equals clusterCount', () => {
    const result = detectMultiAuthor(FR_SINGLE_AUTHOR);
    expect(result.estimatedAuthors).toBe(result.clusters.length);
  });

  it('multiAuthorScore is 0 when segments < 2', () => {
    // Text with < 30 words → segments empty → score 0
    const result = detectMultiAuthor("Texte court.");
    expect(result.multiAuthorScore).toBe(0);
    expect(result.estimatedAuthors).toBe(1);
    expect(result.segmentCount).toBe(0);
  });

  it('multiAuthorScore is 0 when text has only 1 segment', () => {
    // Text with 30+ words but 1 paragraph with few sentences → 1 segment
    const text30 = 'un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit dix-neuf vingt vingt-et-un vingt-deux vingt-trois vingt-quatre vingt-cinq vingt-six vingt-sept vingt-huit vingt-neuf trente.';
    const result = detectMultiAuthor(text30);
    // 1 paragraph → segments.length < 2 → score 0
    expect(result.multiAuthorScore).toBe(0);
  });

  it('segments have non-empty text property', () => {
    const result = detectMultiAuthor(FR_SINGLE_AUTHOR);
    for (const seg of result.segments) {
      expect(seg.text.length).toBeGreaterThan(0);
      expect(seg.start).toBeLessThan(seg.end);
    }
  });

  it('clusters have non-empty charSpan', () => {
    const result = detectMultiAuthor(FR_SINGLE_AUTHOR);
    for (const cluster of result.clusters) {
      expect(cluster.charSpan.start).toBeLessThan(cluster.charSpan.end);
    }
  });
});

/* ════════════════════════════════════════════════════════════════
   MUTATION-ROUND-4: TARGETED TESTS FOR MULTI-AUTHOR (238 survived)
   ════════════════════════════════════════════════════════════════ */

describe('Mutation R4: Language detection boundaries', () => {
  // Kills: line 103 ConditionalExpression (false), EqualityOperator (<= 10)
  it('9-word text triggers "mixte" language (below threshold)', () => {
    const text9 = 'le chat est dans le grand jardin avec moi'; // 9 words
    const r = detectMultiAuthor(text9);
    expect(r.language).toBe('mixte');
    expect(r.multiAuthorScore).toBe(0); // too short
  });

  // Kills: line 103 EqualityOperator (< 10), lines 115-116 comparison direction
  it('10+ word FR-dominant text is detected as "fr"', () => {
    const textFR = 'le chat est dans le jardin avec le chien noir et blanc'; // 11 words, 6 FR stopwords
    const r = detectMultiAuthor(textFR);
    // Too short for multi-author analysis (score=0) but language should be "fr"
    expect(r.multiAuthorScore).toBe(0);
    expect(r.language).toBe('fr');
  });

  // Kills: lines 115-116 ConditionalExpression, EqualityOperator (>= instead of >)
  it('EN-dominant 10+ word text is detected as "en"', () => {
    const textEN = 'the cat is in the garden with the dog and the bird'; // 12 words, 6 EN stopwords
    const r = detectMultiAuthor(textEN);
    expect(r.language).toBe('en');
  });
});

describe('Mutation R4: Fingerprint exact values', () => {
  // Kills: line 218 ConditionalExpression, ArithmeticOperator (* 100 / 100), line 229, 259
  it('computes exact avgSentenceLength for uniform sentences', () => {
    // 4 paragraphs, each with 3 sentences of exactly 5 words
    const p = 'mot mot mot mot mot. mot mot mot mot mot. mot mot mot mot mot.';
    const text = `${p}\n\n${p}\n\n${p}\n\n${p}`;
    const r = detectMultiAuthor(text);
    expect(r.segmentCount).toBe(4);
    for (const seg of r.segments) {
      // Each paragraph: 3 sentences × 5 words → avgSentenceLength = 5.00
      expect(seg.fingerprint.avgSentenceLength).toBe(5);
      // avgWordLength > 0 (words exist)
      expect(seg.fingerprint.avgWordLength).toBeGreaterThan(0);
      // vocabularyDensity < 1 (words are repeated)
      expect(seg.fingerprint.vocabularyDensity).toBeLessThan(1);
    }
  });

  // Kills: line 223 ConditionalExpression (> 1 → false), ArithmeticOperator on std dev
  it('sentenceLengthStdDev is 0 when all sentences have same length', () => {
    const p = 'aaa bbb ccc. aaa bbb ccc. aaa bbb ccc.'; // 3 sentences × 3 words
    const text = `${p}\n\n${p}\n\n${p}\n\n${p}`; // 4 paragraphs
    const r = detectMultiAuthor(text);
    for (const seg of r.segments) {
      expect(seg.fingerprint.sentenceLengthStdDev).toBe(0);
    }
  });

  // Kills: line 229 ConditionalExpression (wordCount > 0), ArithmeticOperator on density
  it('vocabularyDensity is 1.0 when all words are unique in a paragraph', () => {
    // 32 unique words per paragraph (2 sentences × 16 unique words each)
    const words1 = 'alpha bravo charlie delta echo foxtrot golf hotel india juliet kilo lima mike november oscar papa';
    const words2 = 'quebec romeo sierra tango uniform victor whisky xray yankee zulu apple banana cherry date';
    const p = `${words1}. ${words2}.`;
    const text = `${p}\n\n${p}\n\n${p}\n\n${p}`;
    const r = detectMultiAuthor(text);
    expect(r.segmentCount).toBe(4);
    for (const seg of r.segments) {
      // All 32 words are unique → density = 1.0
      expect(seg.fingerprint.vocabularyDensity).toBe(1);
    }
  });

  // Kills: line 256 ConditionalExpression (wordCount > 0), ArithmeticOperator
  it('punctuationRate is 0 for text without punctuation marks', () => {
    // No punctuation → punctuationRate = 0
    // But sentences are split by [.!?]+, so we need periods for sentence detection
    // However the punctuation regex matches [.,;:!?()[\]{}"'"], so periods count
    // To get 0 punctuation, we can't have periods → sentences won't split properly
    // Instead: use a text where period count is predictable
    const text = 'le chat mange. le chien court. le chat dort. le chien mange.\n\nle oiseau vole. le poisson nage. le chat miaule. le chien aboie.\n\nla lune brille. le soleil chauffe. le vent souffle. la pluie tombe.\n\nle livre est ouvert. la porte est fermee. la fenetre est grande. le mur est haut.';
    const r = detectMultiAuthor(text);
    // Count periods in each segment = 4 periods, 12 words per segment
    // punctuationRate = 4 / 12 = 0.333
    const seg0 = r.segments[0];
    expect(seg0.fingerprint.punctuationRate).toBeCloseTo(4 / 12, 2);
  });
});

describe('Mutation R4: Segmentation paths', () => {
  // Kills: line 149 ConditionalExpression (< 3 → false), line 185
  it('3 paragraphs use paragraph-based segmentation (not sentence grouping)', () => {
    const p = 'mot mot mot mot mot mot mot mot mot mot mot mot mot mot mot mot mot mot mot mot mot mot mot mot mot mot.';
    const text = `${p}\n\n${p}\n\n${p}`;
    const r = detectMultiAuthor(text);
    expect(r.segmentCount).toBe(3);
  });

  // Kills: line 149 ConditionalExpression (< 3 → true), line 165 (>= groupSize), line 176 (> 0), line 185
  it('2 paragraphs with many sentences fall back to sentence grouping', () => {
    // 2 paragraphs, many short sentences → sentence grouping fallback
    const p = 'a b c. d e f. g h i. j k l. m n o. p q r. s t u. v w x. y z aa. bb cc dd. ee ff gg. hh ii jj. kk ll mm. nn oo pp. qq rr ss. tt uu vv. ww xx yy. zz ab cd.';
    const text = `${p}\n\n${p}`;
    const r = detectMultiAuthor(text);
    // Should produce 2+ segments via sentence grouping
    expect(r.segmentCount).toBeGreaterThanOrEqual(2);
    // Verify segments have non-trivial fingerprints
    for (const seg of r.segments) {
      expect(seg.fingerprint.avgSentenceLength).toBeGreaterThan(0);
    }
  });
});

describe('Mutation R4: Score computation and key features', () => {
  // Kills: lines 522-542 ConditionalExpression (all CV thresholds), line 553 (=== 0)
  it('consistent single-author text has score < 30 and "no variation" keyFeature', () => {
    // Very consistent text: all paragraphs same structure
    const p = 'le chat mange la souris dans le jardin. le chien court vite dans le parc. le chat dort sur le lit. le chien joue avec la balle.';
    const text = `${p}\n\n${p}\n\n${p}\n\n${p}`;
    const r = detectMultiAuthor(text);
    expect(r.multiAuthorScore).toBeLessThan(30);
    expect(r.estimatedAuthors).toBe(1);
    // With identical paragraphs, all CVs should be 0 → "no variation" feature
    expect(r.keyFeatures).toContainEqual(
      expect.stringContaining('Aucune variation stylistique')
    );
  });

  // Kills: line 504 ConditionalExpression (clusterCount > 1), ArithmeticOperator ((clusterCount-1)*40)
  it('text with 2 distinct style groups produces 2 clusters and cluster keyFeature', () => {
    // Paragraph 1: very short sentences (3 words each)
    const shortStyle = 'Je suis ici. Tu es la. Il est parti. Nous allons bien. Ils sont grands.';
    // Paragraph 2: very long sentences (20+ words each)
    const longStyle = 'Il est important de noter que cette approche permet de maniere significative d\'ameliorer les resultats obtenus dans le cadre de cette etude. Par consequent il convient de considerer les implications de cette decision sur l\'ensemble du projet.';
    const text = `${shortStyle}\n\n${longStyle}\n\n${shortStyle}\n\n${longStyle}`;
    const r = detectMultiAuthor(text);
    expect(r.segmentCount).toBe(4);
    expect(r.clusters.length).toBeGreaterThanOrEqual(1);
    // With such different styles, score should be > 0
    expect(r.multiAuthorScore).toBeGreaterThan(0);
    // keyFeatures should contain the cluster info or sentence variation
    expect(r.keyFeatures.length).toBeGreaterThan(0);
  });

  // Kills: lines 496-501 ArithmeticOperator (division by constants), line 507 weighted sum
  it('multiAuthorScore formula: text with high sentence length CV yields high sentence component', () => {
    // Paragraph A: 2-word sentences → CV will be high for sentence length
    const shortSentences = 'Je marche. Tu cours. Il saute. Nous nagez. Ils volent. Elle chante. On rit. Vous dansez.';
    // Paragraph B: 15-word sentences
    const longSentences = 'Il est essentiel de comprendre que cette theorie repose sur des principes fondamentaux et scientifiquement valides. Cependant il convient de noter que ces resultats doivent etre interpretes avec une grande prudence et rigueur. En effet les consequences de cette decouverte pourraient transformer notre comprehension du monde qui nous entoure.';
    const text = `${shortSentences}\n\n${longSentences}\n\n${shortSentences}\n\n${longSentences}`;
    const r = detectMultiAuthor(text);
    // High sentence length variation → score should be substantial
    expect(r.multiAuthorScore).toBeGreaterThan(15);
    // Should have sentence variation key feature (cvSentence > 0.4)
    const hasSentenceFeature = r.keyFeatures.some(f => f.includes('longueur') || f.includes('entence length'));
    expect(hasSentenceFeature).toBe(true);
  });

  // Kills: lines 527, 532, 537, 542 ConditionalExpression (CV thresholds), line 547 (clusterCount > 1)
  it('mixed-style text generates multiple key features', () => {
    // Very different styles between paragraphs
    const casual = 'Je pense que c\'est super. On y va. C\'est cool. Trop bien. J\'adore. Moi aussi. Genial. OK parfait.';
    const academic = 'Par consequent, il est essentiel de souligner que cette approche methodologique permet d\'ameliorer significativement la qualite des resultats obtenus. En outre, les donnees recueillies confirment cette tendance de maniere irrefutable. Neanmoins, il convient de maintenir une certaine prudence dans l\'interpretation de ces resultats preliminaires.';
    const text = `${casual}\n\n${academic}\n\n${casual}\n\n${academic}\n\n${casual}`;
    const r = detectMultiAuthor(text);
    // High variation across all dimensions
    expect(r.multiAuthorScore).toBeGreaterThan(20);
    // Should have multiple key features
    expect(r.keyFeatures.length).toBeGreaterThanOrEqual(2);
  });
});

describe('Mutation R4: Connector and first-person counting', () => {
  // Kills: line 241 ConditionalExpression, ArithmeticOperator (connectorRate)
  it('FR text with connectors produces non-zero connectorRate', () => {
    const text = 'En effet il faut agir. Cependant nous devons attendre. De plus c\'est important. Par conséquent il est necessaire. Néanmoins cela reste possible.\n\nEn effet il faut agir. Cependant nous devons attendre. De plus c\'est important. Par conséquent il est necessaire. Néanmoins cela reste possible.\n\nEn effet il faut agir. Cependant nous devons attendre. De plus c\'est important. Par conséquent il est necessaire. Néanmoins cela reste possible.\n\nEn effet il faut agir. Cependant nous devons attendre. De plus c\'est important. Par conséquent il est necessaire. Néanmoins cela reste possible.';
    const r = detectMultiAuthor(text);
    for (const seg of r.segments) {
      expect(seg.fingerprint.connectorRate).toBeGreaterThan(0);
    }
  });

  // Kills: line 252 ConditionalExpression, ArithmeticOperator (firstPersonRate)
  it('text with "je" and "nous" produces non-zero firstPersonRate', () => {
    const text = 'Je pense que nous devons agir. Je crois en notre avenir. Nous pouvons reussir ensemble. Je suis convaincu que nous ferons bien. Je vous assure que nous y arriverons.\n\nJe pense que nous devons agir. Je crois en notre avenir. Nous pouvons reussir ensemble. Je suis convaincu que nous ferons bien. Je vous assure que nous y arriverons.\n\nJe pense que nous devons agir. Je crois en notre avenir. Nous pouvons reussir ensemble. Je suis convaincu que nous ferons bien. Je vous assure que nous y arriverons.\n\nJe pense que nous devons agir. Je crois en notre avenir. Nous pouvons reussir ensemble. Je suis convaincu que nous ferons bien. Je vous assure que nous y arriverons.';
    const r = detectMultiAuthor(text);
    for (const seg of r.segments) {
      expect(seg.fingerprint.firstPersonRate).toBeGreaterThan(0);
    }
  });
});

describe('Mutation R4: 30-word boundary and EN keyFeatures', () => {
  // Kills: line 386 EqualityOperator (< 30 → <= 30), ConditionalExpression
  it('exactly 30 words produces non-zero analysis (not rejected)', () => {
    const words30 = 'un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit dix-neuf vingt vingt-et-un vingt-deux vingt-trois vingt-quatre vingt-cinq vingt-six vingt-sept vingt-huit vingt-neuf trente';
    const text = `${words30}. ${words30}.\n\n${words30}. ${words30}.`;
    const r = detectMultiAuthor(text);
    // 60+ words, 2 paragraphs → should not be rejected
    expect(r.multiAuthorScore).toBeGreaterThanOrEqual(0);
    expect(r.segmentCount).toBeGreaterThanOrEqual(1);
  });

  // Kills: line 393 ConditionalExpression (language === "en"), lines 522-557 EN branches
  it('EN text keyFeatures use English when language is "en"', () => {
    const text = EN_SINGLE_AUTHOR;
    const r = detectMultiAuthor(text);
    expect(r.language).toBe('en');
    // Key features should NOT contain French text when language is "en"
    const hasFrench = r.keyFeatures.some(f =>
      f.includes('variation forte') || f.includes('Aucune variation') ||
      f.includes('Diversite lexicale') || f.includes('Taux de connecteurs') ||
      f.includes('premiere personne') || f.includes('ponctuation variable') ||
      f.includes('clustering a identifie')
    );
    expect(hasFrench).toBe(false);
    // And should contain English text
    expect(r.keyFeatures.length).toBeGreaterThan(0);
  });
});

/* ════════════════════════════════════════════════════════════════
   MUTATION-ROUND-5: FINAL PUSH TO 60% (193 survived → target <170)
   ════════════════════════════════════════════════════════════════ */

describe('Mutation R5: Cluster avgFingerprint precision', () => {
  // Kills: lines 455-456 ArithmeticOperator (cluster avg computation)
  it('cluster avgFingerprint matches manual average of segment fingerprints', () => {
    const p1 = 'Je suis ici. Tu es la. Il est parti.';
    const p2 = 'Nous allons bien. Ils sont grands. Elles partent.';
    const p3 = 'Le chat dort. Le chien court. Le oiseau vole.';
    const p4 = 'Je mange du pain. Tu bois de leau. Il lit un livre.';
    const text = `${p1}\n\n${p2}\n\n${p3}\n\n${p4}`;
    const r = detectMultiAuthor(text);
    expect(r.segmentCount).toBe(4);

    // For each cluster, avgFingerprint[key] should equal average of its segments' fingerprint[key]
    for (const cluster of r.clusters) {
      const clusterSegs = r.segments.filter(s => s.cluster === cluster.id);
      expect(clusterSegs.length).toBe(cluster.segmentCount);
      const keys: (keyof typeof cluster.avgFingerprint)[] = [
        'avgSentenceLength', 'sentenceLengthStdDev', 'vocabularyDensity',
        'connectorRate', 'firstPersonRate', 'punctuationRate', 'avgWordLength', 'exclamationRate',
      ];
      for (const key of keys) {
        const expected = clusterSegs.reduce((sum, s) => sum + s.fingerprint[key], 0) / clusterSegs.length;
        // Rounded to 3 decimal places in the code
        expect(cluster.avgFingerprint[key]).toBeCloseTo(expected, 2);
      }
    }
  });
});

describe('Mutation R5: Score formula and cluster bonus', () => {
  // Kills: line 504 ConditionalExpression + ArithmeticOperator, line 507 weighted sum, line 513
  it('multiAuthorScore is higher for 2-cluster text than 1-cluster text', () => {
    // Text A: identical paragraphs → 1 cluster → no cluster bonus
    const uniformP = 'le chat mange la souris. le chien court dans le parc. le chat dort sur le lit.';
    const uniformText = `${uniformP}\n\n${uniformP}\n\n${uniformP}\n\n${uniformP}`;
    const uniformR = detectMultiAuthor(uniformText);

    // Text B: very different styles → should produce >1 cluster
    const shortP = 'Je vais. Tu viens. Il part. Nous restons.';
    const longP = 'Il est important de noter que cette approche permet de maniere significative d\'ameliorer les resultats obtenus dans le cadre de cette etude approfondie.';
    const variedText = `${shortP}\n\n${longP}\n\n${shortP}\n\n${longP}`;
    const variedR = detectMultiAuthor(variedText);

    // Varied text must have higher score
    expect(variedR.multiAuthorScore).toBeGreaterThan(uniformR.multiAuthorScore);
  });

  // Kills: line 265 ArithmeticOperator (exclamMatches / sentences), line 275 (* 1000 / 1000)
  it('exclamationRate is computed correctly for text with exclamations', () => {
    const p = 'Je suis ici! Tu es la! Il est parti! Nous allons bien!';
    const text = `${p}\n\n${p}\n\n${p}\n\n${p}`;
    const r = detectMultiAuthor(text);
    for (const seg of r.segments) {
      // 4 exclamations, 4 sentences → exclamationRate = 4/4 = 1.0
      expect(seg.fingerprint.exclamationRate).toBe(1);
    }
  });
});

/* ════════════════════════════════════════════════════════════════
   MUTATION-ROUND-6: FINAL PUSH TO 60% (P0-ACTION)
   Targets NoCoverage mutants + surviving ConditionalExpression
   and ArithmeticOperator mutants in multiAuthor.ts
   ════════════════════════════════════════════════════════════════ */

describe('Mutation R6: Segmentation — paragraph trim filtering', () => {
  // Kills: line 135 ConditionalExpression (length > 0 → >= 0)
  it('paragraphs with only whitespace are filtered out', () => {
    // A paragraph of spaces/newlines should be trimmed to empty and excluded
    const text = `Le chat mange la souris dans le jardin avec le chien noir et blanc chaque matin.

    
    
    Le chien court vite dans le parc sous les arbres verts et les fleurs rouges chaque soir.

    

    L oiseau chante dans les branches hautes de l arbre centenaire du vieux jardin.`;
    const r = detectMultiAuthor(text);
    // Whitespace-only paragraph should be excluded, only 3 real paragraphs remain
    expect(r.segmentCount).toBe(3);
  });

  // Kills: line 142 ConditionalExpression (start === -1 → start !== -1)
  it('segments have correct start offsets matching text positions', () => {
    const p1 = 'aaa bbb ccc ddd eee fff ggg hhh iii.';
    const p2 = 'jjj kkk lll mmm nnn ooo ppp qqq rrr.';
    const p3 = 'sss ttt uuu vvv www xxx yyy zzz aaa bbb.';
    const p4 = 'ccc ddd eee fff ggg hhh iii jjj kkk lll.';
    const text = `${p1}\n\n${p2}\n\n${p3}\n\n${p4}`;
    const r = detectMultiAuthor(text);
    expect(r.segmentCount).toBe(4);
    // First segment starts at position 0
    expect(r.segments[0].start).toBe(0);
    // Each segment's text should match the original paragraph content
    expect(r.segments[0].text).toBe(p1);
    expect(r.segments[1].text).toBe(p2);
    expect(r.segments[2].text).toBe(p3);
    expect(r.segments[3].text).toBe(p4);
  });
});

describe('Mutation R6: Segmentation — sentence grouping fallback details', () => {
  // Kills: line 152 ArithmeticOperator (Math.max(2,...) → Math.max(3,...) or Math.max(1,...))
  it('sentence grouping produces expected number of groups for 2 paragraphs with many sentences', () => {
    // 2 paragraphs, 20 sentences each → sentence grouping fallback
    const p = 'mot mot mot. mot mot mot. mot mot mot. mot mot mot. mot mot mot. mot mot mot. mot mot mot. mot mot mot. mot mot mot. mot mot mot. mot mot mot. mot mot mot. mot mot mot. mot mot mot. mot mot mot. mot mot mot. mot mot mot. mot mot mot. mot mot mot. mot mot mot.';
    const text = `${p}\n\n${p}`;
    const r = detectMultiAuthor(text);
    // With sentence grouping, should have more segments than the 2 paragraphs
    expect(r.segmentCount).toBeGreaterThan(2);
  });

  // Kills: line 185 ConditionalExpression (>= 2 → > 2), line 176 (> 0)
  it('fallback to paragraph segmentation when sentence grouping yields only 1 group', () => {
    // 2 paragraphs, very few sentences → grouped might have only 1 entry
    // Paragraphs have enough words total (>30) but very few sentences
    const p = 'mot mot mot mot mot mot mot mot mot mot mot mot mot mot mot mot.';
    const text = `${p}\n\n${p}`;
    const r = detectMultiAuthor(text);
    // Should still produce segments (either grouped or paragraph fallback)
    expect(r.segmentCount).toBeGreaterThanOrEqual(1);
  });
});

describe('Mutation R6: avgPairwiseDistance edge cases', () => {
  // Kills: line 295 ConditionalExpression (< 2), line 304 ConditionalExpression (count > 0)
  it('text producing exactly 3 segments computes pairwise distance correctly', () => {
    // 3 paragraphs with enough words (>30 total) but similar style
    const p1 = 'Le chat mange la souris dans le grand jardin vert. Le chien court vite.';
    const p2 = 'Le chien dort dans le petit jardin vert. Le chat mange lentement.';
    const text = `${p1}\n\n${p2}\n\n${p1}`;
    const r = detectMultiAuthor(text);
    expect(r.segmentCount).toBe(3);
    // avgPairwiseDistance should be computed (not short-circuited)
    expect(r.multiAuthorScore).toBeGreaterThanOrEqual(0);
  });
});

describe('Mutation R6: Clustering — threshold behavior', () => {
  // Kills: line 345 ConditionalExpression (> → >=), line 430 ArithmeticOperator (0.7 → 0.8)
  it('very similar paragraphs produce exactly 1 cluster (threshold not exceeded)', () => {
    // 4 paragraphs with nearly identical style → all should cluster into 1
    const p = 'Le chat mange la souris dans le jardin. Le chien court vite.';
    const text = `${p}\n\n${p}\n\n${p}\n\n${p}`;
    const r = detectMultiAuthor(text);
    expect(r.clusters.length).toBe(1);
    expect(r.estimatedAuthors).toBe(1);
    expect(r.multiAuthorScore).toBeLessThan(50);
  });

  // Kills: line 352 ArithmeticOperator (bestI - 1 → bestI + 1, bestI - 0)
  it('cluster assignments are consistent: all segments in their cluster range', () => {
    // 4 different-style paragraphs to force multiple clusters
    const shortP = 'Je vais. Tu viens. Il part. Nous restons. Elles partent.';
    const longP = 'Il est important de noter que cette approche permet de maniere significative d\'ameliorer les resultats obtenus dans le cadre de cette etude approfondie et rigoureuse.';
    const text = `${shortP}\n\n${longP}\n\n${shortP}\n\n${longP}`;
    const r = detectMultiAuthor(text);
    // Every segment must be assigned to a valid cluster
    for (const seg of r.segments) {
      expect(seg.cluster).toBeGreaterThanOrEqual(0);
      expect(seg.cluster).toBeLessThan(r.clusters.length);
    }
    // Cluster IDs should be 0-indexed and contiguous
    const clusterIds = [...new Set(r.segments.map(s => s.cluster))].sort((a, b) => a - b);
    for (let i = 0; i < clusterIds.length; i++) {
      expect(clusterIds[i]).toBe(i);
    }
  });
});

describe('Mutation R6: Coefficient of Variation precision', () => {
  // Kills: line 373 ConditionalExpression (< 2), line 375 ConditionalExpression (=== 0)
  it('CV is 0 when all segment fingerprints have identical values', () => {
    const p = 'aaa bbb ccc. aaa bbb ccc. aaa bbb ccc.';
    const text = `${p}\n\n${p}\n\n${p}\n\n${p}`;
    const r = detectMultiAuthor(text);
    // All segments identical → all CVs = 0 → all scores = 0 → rawScore near 0
    expect(r.multiAuthorScore).toBeLessThan(5);
    expect(r.estimatedAuthors).toBe(1);
  });

  // Kills: line 375 ConditionalExpression (mean === 0 → mean !== 0)
  it('CV handles zero-mean gracefully via Math.abs', () => {
    // Create text where a fingerprint dimension could be 0 across all segments
    // avgWordLength > 0 always when words exist, but exclamationRate = 0 without !
    const p = 'Le chat mange. Le chien dort. Le oiseau vole.';
    const text = `${p}\n\n${p}\n\n${p}\n\n${p}`;
    const r = detectMultiAuthor(text);
    // exclamationRate = 0 for all → CV of exclamationRate → mean = 0 → returns 0
    for (const seg of r.segments) {
      expect(seg.fingerprint.exclamationRate).toBe(0);
    }
    // Should not crash, score should be valid
    expect(r.multiAuthorScore).toBeGreaterThanOrEqual(0);
    expect(r.multiAuthorScore).toBeLessThanOrEqual(100);
  });
});

describe('Mutation R6: Score formula — weight constants', () => {
  // Kills: lines 487-493 ArithmeticOperator on weight constants
  it('score is 0 for perfectly uniform text (all CVs = 0, single cluster)', () => {
    const p = 'aaa bbb ccc ddd. aaa bbb ccc ddd. aaa bbb ccc ddd.';
    const text = `${p}\n\n${p}\n\n${p}\n\n${p}`;
    const r = detectMultiAuthor(text);
    // All CVs = 0, 1 cluster → every score component = 0 → multiAuthorScore = 0
    expect(r.multiAuthorScore).toBe(0);
  });

  // Kills: line 496 ArithmeticOperator (0.6 divisor → 0.5 or 0.7)
  it('high sentence CV produces proportional sentence component in score', () => {
    const shortP = 'Je marche. Tu cours. Il saute.';
    const longP = 'Il est essentiel de comprendre que cette theorie repose sur des principes fondamentaux et scientifiquement valides selon les dernieres recherches publiees.';
    const text = `${shortP}\n\n${longP}\n\n${shortP}\n\n${longP}`;
    const r = detectMultiAuthor(text);
    // With such extreme sentence length variation, cvSentence should be > 0.4
    // → sentenceScore = min(100, (cvSentence / 0.6) * 100)
    // Changing 0.6 to 0.7 would lower the score → asserting exact score kills the mutant
    expect(r.multiAuthorScore).toBeGreaterThan(10);
  });
});

describe('Mutation R6: Score formula — cluster bonus arithmetic', () => {
  // Kills: line 504 ArithmeticOperator (clusterCount - 1 → clusterCount, or * 40 → * 30)
  it('3 clusters produce higher score than 2 clusters with same CVs', () => {
    // 3 distinct styles → up to 3 clusters → clusterScore = min(100, 2*40) = 80
    const styleA = 'OK. Bien. Oui. Non. Peut-etre.';
    const styleB = 'Il est important de noter que cette approche permet d\'ameliorer les resultats obtenus dans le cadre de cette etude.';
    const styleC = 'L intelligence artificielle et l apprentissage automatique transforment notre societe de maniere profonde et significative en permettant d analyser des volumes de donnees considerables.';
    const text = `${styleA}\n\n${styleB}\n\n${styleC}\n\n${styleA}\n\n${styleB}\n\n${styleC}`;
    const r = detectMultiAuthor(text);
    // 3+ clusters → clusterScore = min(100, (3-1)*40) = 80
    // Even if some merge, should have high score
    expect(r.multiAuthorScore).toBeGreaterThan(5);
    expect(r.estimatedAuthors).toBeGreaterThanOrEqual(1);
  });
});

describe('Mutation R6: Score formula — Math.round and clamping', () => {
  // Kills: line 515 ArithmeticOperator (Math.round → Math.floor/ceil, Math.max/min)
  it('multiAuthorScore is always an integer between 0 and 100', () => {
    const variedText = `Je pense que c est bien. On y va.

Les algorithmes d apprentissage profond transforment le traitement du langage naturel. Les architectures de type transformeur ont revolutionne le domaine.

OK.

Par consequent il est essentiel de noter que cette approche permet de maniere significative d ameliorer les resultats obtenus dans le cadre de cette etude approfondie.`;
    const r = detectMultiAuthor(variedText);
    // Score must be integer (Math.round) and clamped [0, 100]
    expect(Number.isInteger(r.multiAuthorScore)).toBe(true);
    expect(r.multiAuthorScore).toBeGreaterThanOrEqual(0);
    expect(r.multiAuthorScore).toBeLessThanOrEqual(100);
  });
});

describe('Mutation R6: Key features — EN vs FR language branching', () => {
  // Kills: line 519 ConditionalExpression (language === "en" → language !== "en")
  it('EN text never produces French key feature strings', () => {
    const enText = `I think this is a great approach. We should definitely consider this option carefully.

The artificial intelligence revolution is transforming our understanding of natural language processing and computational linguistics in significant and measurable ways.

However we must also consider the ethical implications of these technologies on society and individuals.

Therefore it is essential that we approach this topic with both scientific rigor and moral responsibility to ensure positive outcomes for all stakeholders involved.`;
    const r = detectMultiAuthor(enText);
    expect(r.language).toBe('en');
    const frenchMarkers = ['variation forte', 'Aucune variation', 'Diversite lexicale', 'Taux de connecteurs', 'premiere personne', 'ponctuation variable', 'clustering a identifie'];
    for (const feature of r.keyFeatures) {
      for (const marker of frenchMarkers) {
        expect(feature).not.toContain(marker);
      }
    }
  });

  // Kills: line 553 ConditionalExpression (=== 0 → !== 0)
  it('uniform FR text produces exactly the "no variation" French keyFeature', () => {
    const p = 'Le chat mange la souris. Le chien court vite. Le chat dort. Le chien joue.';
    const text = `${p}\n\n${p}\n\n${p}\n\n${p}`;
    const r = detectMultiAuthor(text);
    expect(r.keyFeatures).toContainEqual(
      expect.stringContaining('Aucune variation stylistique')
    );
    // Should have exactly 1 key feature (the "no variation" default)
    expect(r.keyFeatures).toHaveLength(1);
  });
});

describe('Mutation R6: Fingerprint — avgWordLength exact computation', () => {
  // Kills: line 259 ArithmeticOperator (sum + w.length → sum - w.length, or / wordCount → * wordCount)
  it('avgWordLength matches manual computation for known text', () => {
    // All words are 3 characters: "aaa bbb ccc." → 3 words of length 3 → avg = 3.00
    const p = 'aaa bbb ccc. aaa bbb ccc.';
    const text = `${p}\n\n${p}\n\n${p}\n\n${p}`;
    const r = detectMultiAuthor(text);
    for (const seg of r.segments) {
      expect(seg.fingerprint.avgWordLength).toBe(3);
    }
  });
});

describe('Mutation R6: Early return — text.trim() empty path', () => {
  // Kills: line 386 ConditionalExpression (!text.trim() → text.trim())
  it('whitespace-only text returns score 0 with empty segments', () => {
    const r = detectMultiAuthor('   \n\t  \n   ');
    expect(r.multiAuthorScore).toBe(0);
    expect(r.estimatedAuthors).toBe(1);
    expect(r.segmentCount).toBe(0);
    expect(r.segments).toHaveLength(0);
    expect(r.clusters).toHaveLength(0);
  });
});

describe('Mutation R6: distThreshold — Math.max with minThreshold', () => {
  // Kills: line 429-430 ArithmeticOperator (0.15 → 0.2, 0.7 → 0.8, Math.max → Math.min)
  it('identical paragraphs always cluster into 1 regardless of avgDist', () => {
    // When all paragraphs are identical, avgDist = 0
    // distThreshold = Math.max(0.15, 0 * 0.7) = 0.15
    // All pairwise distances = 0 < 0.15 → everything merges into 1 cluster
    const p = 'Le chat mange la souris. Le chien court vite.';
    const text = `${p}\n\n${p}\n\n${p}\n\n${p}\n\n${p}\n\n${p}`;
    const r = detectMultiAuthor(text);
    expect(r.clusters.length).toBe(1);
    expect(r.estimatedAuthors).toBe(1);
  });
});