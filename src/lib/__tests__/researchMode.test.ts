import { describe, it, expect, beforeEach } from 'vitest';
import {
  getResearchSession,
  addResearchAnalysis,
  removeResearchAnalysis,
  setComparison,
  clearResearchSession,
} from '../innovationCenterStore';
import type { AIAnalysisResult } from '../textAnalysis';

const LONG_AI_TEXT =
  "In today's rapidly evolving digital landscape, artificial intelligence continues to reshape numerous industries " +
  "and transform the way we approach complex problems. Many experts believe that leveraging these powerful tools " +
  "might help optimize various engagement metrics across multiple platforms. It's important to note that " +
  "comprehensive solutions require careful consideration of multiple factors. The key takeaway here is that " +
  "successful implementation depends on a thorough understanding of both the technology and the people involved. " +
  "Furthermore, it's essential to recognize that while these advancements offer significant opportunities, " +
  "they also present unique challenges that must be addressed through careful planning and strategic thinking. " +
  "Additionally, organizations should consider the implications of deploying such technologies at scale, " +
  "ensuring that ethical considerations remain at the forefront of decision-making processes. " +
  "In conclusion, the intersection of innovation and practical application creates a compelling narrative " +
  "that drives progress and shapes our collective future in ways we are only beginning to understand.";

describe('Research Mode — store functions', () => {
  beforeEach(() => {
    clearResearchSession();
  });

  it('initial session is empty', () => {
    const session = getResearchSession();
    expect(session.analyses).toHaveLength(0);
    expect(session.comparisonIds).toBeNull();
  });

  it('addResearchAnalysis with >200 char text adds analysis with valid result', () => {
    expect(LONG_AI_TEXT.length).toBeGreaterThan(200);
    const result = addResearchAnalysis('Test GPT-4', LONG_AI_TEXT);
    const session = getResearchSession();
    expect(session.analyses).toHaveLength(1);
    const analysis = session.analyses[0];
    expect(analysis.id).toMatch(/^research-\d+$/);
    expect(analysis.label).toBe('Test GPT-4');
    expect(analysis.text).toBe(LONG_AI_TEXT);
    expect(analysis.timestamp).toBeTruthy();
    expect(analysis.result).toBe(result);
  });

  it('result has score, classification, and all module scores', () => {
    const result = addResearchAnalysis('Module Check', LONG_AI_TEXT);
    // Composite score
    expect(typeof result.score).toBe('number');
    expect(result.score).toBeGreaterThanOrEqual(0);
    // Classification
    expect(result.classification).toBeTruthy();
    expect(result.classificationLabel).toBeTruthy();
    // All module scores present and numeric
    const moduleKeys = [
      'burstinessScore', 'vocabularyScore', 'transitionScore', 'perfectionScore',
      'voiceScore', 'perplexityScore', 'depthScore', 'structureScore',
      'semanticRepetitionScore', 'personalizationScore', 'paraphraseScore', 'styleScore',
      'paragraphBalanceScore', 'entropyScore', 'compressionRatioScore', 'zipfScore',
      'passiveVoiceScore', 'forensicsScore', 'humanizationScore', 'sucksScore',
    ];
    for (const key of moduleKeys) {
      expect(typeof (result as Record<string, unknown>)[key]).toBe('number');
    }
    // Arrays
    expect(Array.isArray(result.checklist)).toBe(true);
    expect(Array.isArray(result.details)).toBe(true);
    expect(typeof result.patternCount).toBe('number');
    // Style fingerprint
    expect(result.styleFingerprint).toBeDefined();
  });

  it('removeResearchAnalysis removes the analysis', () => {
    addResearchAnalysis('To Remove', LONG_AI_TEXT);
    const session = getResearchSession();
    expect(session.analyses).toHaveLength(1);
    const id = session.analyses[0].id;
    removeResearchAnalysis(id);
    expect(getResearchSession().analyses).toHaveLength(0);
  });

  it('removeResearchAnalysis clears comparison if the removed id is in comparisonIds', () => {
    const r1 = addResearchAnalysis('A', LONG_AI_TEXT);
    const r2 = addResearchAnalysis('B', LONG_AI_TEXT);
    const session = getResearchSession();
    setComparison([session.analyses[0].id, session.analyses[1].id]);
    expect(getResearchSession().comparisonIds).not.toBeNull();
    removeResearchAnalysis(session.analyses[0].id);
    expect(getResearchSession().comparisonIds).toBeNull();
  });

  it('setComparison works', () => {
    addResearchAnalysis('X', LONG_AI_TEXT);
    addResearchAnalysis('Y', LONG_AI_TEXT);
    const session = getResearchSession();
    setComparison([session.analyses[0].id, session.analyses[1].id]);
    expect(getResearchSession().comparisonIds).toEqual([session.analyses[0].id, session.analyses[1].id]);
    setComparison(null);
    expect(getResearchSession().comparisonIds).toBeNull();
  });

  it('clearResearchSession clears everything', () => {
    addResearchAnalysis('A', LONG_AI_TEXT);
    addResearchAnalysis('B', LONG_AI_TEXT);
    const session = getResearchSession();
    setComparison([session.analyses[0].id, session.analyses[1].id]);
    clearResearchSession();
    const fresh = getResearchSession();
    expect(fresh.analyses).toHaveLength(0);
    expect(fresh.comparisonIds).toBeNull();
  });

  it('comparing two analyses shows differences', () => {
    addResearchAnalysis('Text Alpha', LONG_AI_TEXT);
    // Second text with different characteristics
    const differentText =
      "J'ai toujours pensé que la cuisine française était la meilleure. Mon grand-père me disait souvent " +
      "que les recettes de famille valaient mieux que n'importe quel restaurant étoilé. Et vous savez quoi ? " +
      "Il avait raison. Chaque dimanche, toute la famille se réunissait autour d'une grande table en chêne, " +
      "et ma grand-mère préparait son célèbre coq au vin. Le parfum envahissait toute la maison, " +
      "et les enfants couraient dans le jardin en attendant le repas. C'étaient des moments simples, " +
      "mais ils restent gravés dans ma mémoire comme les plus beaux de mon enfance. " +
      "Je ne crois pas qu'aucune intelligence artificielle puisse recréer cette chaleur humaine, " +
      "cette authenticité qui fait le sel de notre existence. La vie n'est pas un algorithme.";
    addResearchAnalysis('Text Beta', differentText);
    const session = getResearchSession();
    setComparison([session.analyses[0].id, session.analyses[1].id]);
    const comp = getResearchSession();
    const a = comp.analyses.find(x => x.id === comp.comparisonIds![0])!;
    const b = comp.analyses.find(x => x.id === comp.comparisonIds![1])!;
    // Compute deltas for module scores
    const moduleKeys = [
      'burstinessScore', 'vocabularyScore', 'transitionScore', 'perfectionScore',
      'voiceScore', 'perplexityScore', 'depthScore',
    ] as const;
    let hasDifference = false;
    for (const key of moduleKeys) {
      const delta = (b.result[key] as number) - (a.result[key] as number);
      if (delta !== 0) hasDifference = true;
    }
    // With two clearly different texts, there should be at least some difference
    expect(hasDifference).toBe(true);
    // Also check the global score differs
    const scoreDelta = Math.abs(b.result.score - a.result.score);
    expect(scoreDelta).toBeGreaterThan(0);
  });
});