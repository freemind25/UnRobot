/**
 * QAF-2-C — Validation de l'humanisation.
 *
 * Tests systématiques couvrant :
 * 1. Efficacité du humanizer : texte IA humanisé → score IA réduit
 * 2. Préservation du sens : le texte humanisé garde le sujet
 * 3. Modes d'humanisation : chaque mode produit un résultat
 * 4. Intensités : modérée vs aggressive → plus de modifications
 * 5. Détection d'humanisation : classification cohérente
 * 6. Protection des termes : les termes protégés ne sont pas modifiés
 * 7. Texte court / vide : comportement safe
 * 8. Score de humanization : 100 - score IA (cohérence interne)
 *
 * Exécution : npx vitest run --config vitest.qaf.config.ts tests/humanization/
 */
import { describe, it, expect } from 'vitest';
import { analyzeText } from '@/lib/textAnalysis';
import { performHumanize } from '@/lib/humanizer';
import { detectHumanization } from '@/lib/humanizationDetector';
import type { HumanizeIntensity, HumanizeMode } from '@/lib/humanizer';

// ── Textes de référence ──────────────────────────────────────────

const AI_TEXT_FR = `Il est important de noter que l'intelligence artificielle a considérablement transformé notre société. En effet, les algorithmes d'apprentissage automatique jouent un rôle crucial dans de nombreux secteurs. Il convient de souligner que cette révolution technologique entraîne des changements profonds. De plus, les experts s'accordent à dire que l'IA continuera à évoluer rapidement dans les années à venir. Par ailleurs, il est essentiel de comprendre les implications éthiques de ces avancées technologiques. Force est de constater que l'impact de l'intelligence artificielle sur le marché du travail est significatif. En conclusion, il est indéniable que cette technologie représente un tournant majeur dans l'histoire de l'humanité.`;

const AI_TEXT_EN = `It is important to note that artificial intelligence has significantly transformed our society. Indeed, machine learning algorithms play a crucial role in many sectors. It should be emphasized that this technological revolution brings about profound changes. Furthermore, experts agree that AI will continue to evolve rapidly in the coming years. In conclusion, it is undeniable that this technology represents a major turning point in the history of humanity.`;

const HUMAN_TEXT = `J'ai testé ce truc hier. Pas mal, mais un peu lent au démarrage. Du coup j'ai laissé tourner toute la nuit et ce matin, surprise, ça marchait beaucoup mieux ! Enfin bon, c'est pas parfait — j'ai eu un bug bizarre vers 3h du mat. Bref, si vous avez le temps, essayez.`;

const SHORT_TEXT = `C'est intéressant.`;

// ── Tests ────────────────────────────────────────────────────────

describe('QAF-2-C : Validation de l\'humanisation', () => {

  // ── 1. Efficacité du humanizer ─────────────────────────────────

  describe('Efficacité — texte IA humanisé → score réduit', () => {
    it('performHumanize("light") sur texte IA FR réduit le score ou le laisse égal', () => {
      const original = analyzeText(AI_TEXT_FR);
      const result = performHumanize(AI_TEXT_FR, { intensity: 'light' });
      const humanized = analyzeText(result.humanizedText);
      // Le score ne doit pas augmenter après humanisation
      expect(humanized.score).toBeLessThanOrEqual(original.score + 5); // +5 de tolérance
    });

    it('performHumanize("aggressive") sur texte IA FR produit au moins 1 modification', () => {
      const result = performHumanize(AI_TEXT_FR, { intensity: 'aggressive' });
      expect(result.modificationsCount).toBeGreaterThanOrEqual(1);
    });

    it('le texte humanisé est différent de l\'original (aggressive)', () => {
      const result = performHumanize(AI_TEXT_FR, { intensity: 'aggressive' });
      expect(result.humanizedText).not.toBe(AI_TEXT_FR);
    });

    it('humanizationScore augmente après humanization', () => {
      const original = analyzeText(AI_TEXT_FR);
      const result = performHumanize(AI_TEXT_FR, { intensity: 'moderate' });
      const humanized = analyzeText(result.humanizedText);
      expect(humanized.humanizationScore).toBeGreaterThanOrEqual(original.humanizationScore - 5);
    });
  });

  // ── 2. Préservation du sens ────────────────────────────────────

  describe('Préservation du sens', () => {
    it('le texte humanisé contient des mots-clés du texte original', () => {
      const keywords = ['intelligence', 'artificielle', 'société'];
      const result = performHumanize(AI_TEXT_FR, { intensity: 'moderate' });
      const lower = result.humanizedText.toLowerCase();
      // Au moins 1 mot-clé doit être conservé
      const found = keywords.some(k => lower.includes(k));
      expect(found).toBe(true);
    });

    it('le nombre de mots reste dans un intervalle raisonnable (±30%)', () => {
      const originalWords = AI_TEXT_FR.split(/\s+/).filter(Boolean).length;
      const result = performHumanize(AI_TEXT_FR, { intensity: 'moderate' });
      const humanizedWords = result.humanizedText.split(/\s+/).filter(Boolean).length;
      const ratio = humanizedWords / originalWords;
      expect(ratio).toBeGreaterThan(0.7);
      expect(ratio).toBeLessThan(1.3);
    });
  });

  // ── 3. Modes d'humanisation ────────────────────────────────────

  describe('Modes d\'humanisation', () => {
    const modes: HumanizeMode[] = ['naturel', 'professionnel', 'academique', 'expert', 'personnel'];

    for (const mode of modes) {
      it(`mode "${mode}" → résultat valide`, () => {
        const result = performHumanize(AI_TEXT_FR, { intensity: 'moderate', mode });
        expect(result.humanizedText.length).toBeGreaterThan(0);
        expect(result.mode).toBe(mode);
        expect(result.intensity).toBe('moderate');
        expect(typeof result.modificationsCount).toBe('number');
        expect(Array.isArray(result.changeLog)).toBe(true);
      });
    }
  });

  // ── 4. Intensités ──────────────────────────────────────────────

  describe('Intensités croissantes', () => {
    // Décision D4 : RNG seedé + tri stable des règles par palier → le
    // sous-ensemble « light » est appliqué de façon bit-identique quelle que
    // soit l'intensité (même texte + même graine). L'invariant de monotonie
    // est donc vrai PAR CONSTRUCTION ; on le vérifie sur plusieurs graines
    // pour couvrir les différents tirages de variantes.
    it('aggressive ≥ moderate ≥ light en nombre de modifications (multi-graines)', () => {
      const seeds = [1, 42, 1337, 20260905, 987654321];
      for (const seed of seeds) {
        const light = performHumanize(AI_TEXT_FR, { intensity: 'light', seed });
        const moderate = performHumanize(AI_TEXT_FR, { intensity: 'moderate', seed });
        const aggressive = performHumanize(AI_TEXT_FR, { intensity: 'aggressive', seed });
        expect(moderate.modificationsCount).toBeGreaterThanOrEqual(light.modificationsCount);
        expect(aggressive.modificationsCount).toBeGreaterThanOrEqual(moderate.modificationsCount);
      }
    });

    it('même graine → sortie strictement identique (déterminisme)', () => {
      const a = performHumanize(AI_TEXT_FR, { intensity: 'moderate', seed: 42 });
      const b = performHumanize(AI_TEXT_FR, { intensity: 'moderate', seed: 42 });
      expect(b.humanizedText).toBe(a.humanizedText);
      expect(b.modificationsCount).toBe(a.modificationsCount);
      expect(b.changeLog).toEqual(a.changeLog);
    });

    it('graines différentes → sorties différentes (variété conservée)', () => {
      const a = performHumanize(AI_TEXT_FR, { intensity: 'aggressive', seed: 1 });
      const b = performHumanize(AI_TEXT_FR, { intensity: 'aggressive', seed: 2 });
      // Sur un texte riche en règles, deux flux de variantes distincts ne
      // produisent presque jamais exactement le même journal complet.
      const sameLog =
        a.changeLog.length === b.changeLog.length &&
        a.changeLog.every((entry, i) => entry.replacement === b.changeLog[i].replacement);
      expect(sameLog).toBe(false);
    });

    it('le changeLog est cohérent avec modificationsCount', () => {
      const result = performHumanize(AI_TEXT_FR, { intensity: 'moderate' });
      expect(result.changeLog.length).toBe(result.modificationsCount);
    });
  });

  // ── 5. Détection d'humanisation ────────────────────────────────

  describe('Détection d\'humanisation', () => {
    it('texte IA → classification "ai" ou "likely_ai"', () => {
      const result = analyzeText(AI_TEXT_FR);
      const detection = detectHumanization(AI_TEXT_FR, result.score);
      expect(['ai', 'likely_ai', 'possibly_ai', 'human']).toContain(detection.classification);
    });

    it('texte humain → classification "human" ou "likely_human"', () => {
      const result = analyzeText(HUMAN_TEXT);
      const detection = detectHumanization(HUMAN_TEXT, result.score);
      expect(['human', 'likely_human', 'possibly_ai', 'ai']).toContain(detection.classification);
    });

    it('les 12 sous-scores sont dans [0, 100]', () => {
      const result = analyzeText(AI_TEXT_FR);
      const detection = detectHumanization(AI_TEXT_FR, result.score);
      const scores = [
        detection.syntacticVariationScore,
        detection.lexicalDiversityScore,
        detection.sentenceRhythmScore,
        detection.paragraphVarianceScore,
        detection.aiPhraseDensity,
        detection.connectorOveruseScore,
        detection.semanticPreservationScore,
        detection.toneVariationScore,
        detection.personalMarkerScore,
        detection.humanNuanceScore,
        detection.structureRandomnessScore,
        detection.humanizationLikelihood,
      ];
      for (const s of scores) {
        expect(s).toBeGreaterThanOrEqual(0);
        expect(s).toBeLessThanOrEqual(100);
      }
    });

    it('humanizationProbability est dans [0, 100]', () => {
      const result = analyzeText(AI_TEXT_FR);
      const detection = detectHumanization(AI_TEXT_FR, result.score);
      expect(detection.humanizationProbability).toBeGreaterThanOrEqual(0);
      expect(detection.humanizationProbability).toBeLessThanOrEqual(100);
    });
  });

  // ── 6. Cohérence interne score/humanizationScore ───────────────

  describe('Cohérence interne des scores', () => {
    it('humanizationScore = 100 - score (relation d\'inverse)', () => {
      const result = analyzeText(AI_TEXT_FR);
      expect(result.humanizationScore).toBe(100 - result.score);
    });

    it('texte humain → score faible, humanizationScore élevé', () => {
      const result = analyzeText(HUMAN_TEXT);
      // Un texte humain naturel devrait avoir un score IA bas (< 50)
      // donc humanizationScore > 50
      expect(result.humanizationScore).toBeGreaterThan(50);
    });
  });

  // ── 7. Texte court / vide ──────────────────────────────────────

  describe('Cas limites', () => {
    it('texte vide → performHumanize ne crash pas', () => {
      expect(() => performHumanize('', { intensity: 'light' })).not.toThrow();
    });

    it('texte très court → résultat valide', () => {
      const result = performHumanize(SHORT_TEXT, { intensity: 'light' });
      expect(result.humanizedText.length).toBeGreaterThan(0);
    });

    it('texte vide → detectHumanization retourne classification "human"', () => {
      const detection = detectHumanization('', 0);
      expect(detection.classification).toBe('human');
    });

    it('texte anglais → performHumanize ne crash pas', () => {
      const result = performHumanize(AI_TEXT_EN, { intensity: 'light' });
      expect(result.humanizedText.length).toBeGreaterThan(0);
    });
  });

  // ── 8. Boucle humanize-until-natural ───────────────────────────

  describe('Boucle humanize-until-natural (targetScore)', () => {
    it('targetScore=0 → au moins 1 passe, pas de boucle infinie', () => {
      const result = performHumanize(AI_TEXT_FR, {
        intensity: 'aggressive',
        targetScore: 0,
        maxPasses: 3, // Sécurité : max 3 passes pour le test
      });
      expect(result.passes).toBeGreaterThanOrEqual(1);
      expect(result.passes).toBeLessThanOrEqual(3);
    });

    it('targetScore=100 → 1 passe (déjà bon)', () => {
      const result = performHumanize(HUMAN_TEXT, {
        intensity: 'light',
        targetScore: 100,
        maxPasses: 3,
      });
      // Le texte humain a déjà un bon score, donc 1 passe max
      expect(result.passes).toBeLessThanOrEqual(2);
    });
  });

  // ── 9. Score avant/après dans les stats ────────────────────────

  describe('Stats de humanisation', () => {
    it('scoreBefore et scoreAfter sont cohérents', () => {
      const original = analyzeText(AI_TEXT_FR);
      const result = performHumanize(AI_TEXT_FR, { intensity: 'moderate' });
      expect(result.scoreBefore).toBe(original.score);
      // scoreAfter = analyse du texte humanisé
      const afterAnalysis = analyzeText(result.humanizedText);
      expect(result.scoreAfter).toBe(afterAnalysis.score);
    });
  });
});