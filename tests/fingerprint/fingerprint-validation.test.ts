/**
 * QAF-2-B — Validation des empreintes stylistiques (Fingerprint Validation).
 *
 * Tests systématiques couvrant :
 * 1. Stabilité : même texte → même fingerprint (déterminisme)
 * 2. Plages de dimensions : chaque dimension dans des bornes réalistes
 * 3. Sensibilité : textes très différents → distance significative
 * 4. Symétrie : distance(A,B) = distance(B,A)
 * 5. Invariance au format : espaces multiples, retours à la ligne nuls
 * 6. Cohérence intra-texte : sections d'un même texte → faible distance
 * 7. Cohérence du drift : drift(0,0) = pas de drift
 * 8. Goal Profiles : matching et dimension status corrects
 * 9. Consistency Lab : ACI et section status valides
 *
 * Exécution : npx vitest run --config vitest.qaf.config.ts tests/fingerprint/
 */
import { describe, it, expect } from 'vitest';
import { analyzeText, type StyleFingerprint } from '@/lib/textAnalysis';
import {
  computeStyleDistance,
  vectorFromFingerprint,
  compareTexts,
  batchStyleDistances,
  type StyleVector,
} from '@/lib/styleDistance';
import { analyzeSignatureDrift, type FingerprintValues } from '@/lib/signatureDrift';
import { analyzeConsistency } from '@/lib/consistencyLab';
import { compareToGoal, getGoalProfiles } from '@/lib/goalProfiles';
import { buildProfile, parseProfile, serializeProfile } from '@/lib/writerProfile';

// ── Textes de référence ──────────────────────────────────────────

const HUMAN_FR = `J'ai testé ce truc hier. Pas mal, mais un peu lent au démarrage. Du coup j'ai laissé tourner toute la nuit et ce matin, surprise, ça marchait beaucoup mieux ! Enfin bon, c'est pas parfait non plus — j'ai eu un bug bizarre vers 3h du mat.`;

const AI_FR = `Il est important de noter que l'intelligence artificielle a considérablement transformé notre société. En effet, les algorithmes d'apprentissage automatique jouent un rôle crucial dans de nombreux secteurs. Il convient de souligner que cette révolution technologique entraîne des changements profonds. De plus, les experts s'accordent à dire que l'IA continuera à évoluer rapidement.`;

const AI_EN = `It is important to note that artificial intelligence has significantly transformed our society. Indeed, machine learning algorithms play a crucial role in many sectors. It should be emphasized that this technological revolution brings about profound changes. Furthermore, experts agree that AI will continue to evolve rapidly in the coming years.`;

const MULTI_PARA_TEXT = `Premier paragraphe avec du contenu humain authentique. J'ai adoré ce film, franchement, la mise en scène est incroyable et les acteurs sont bluffants. Le réalisateur a réussi à créer une atmosphère unique.

Deuxième paragraphe qui change un peu de ton. Du coup, j'ai envie de le revoir ce week-end avec des amis. On a déjà réservé les places, c'est dire si on était convaincus.

Troisième paragraphe pour tester la cohérence. En gros, si vous aimez le cinéma d'auteur, foncez. Sinon, passez votre chemin — c'est pas pour tout le monde mais c'est un coup de maître.`;

const MEDIUM_TEXT = `Il est important de noter que l'intelligence artificielle a considérablement transformé notre société. En effet, les algorithmes d'apprentissage automatique jouent un rôle crucial dans de nombreux secteurs. Il convient de souligner que cette révolution technologique entraîne des changements profonds. De plus, les experts s'accordent à dire que l'IA continuera à évoluer rapidement dans les années à venir. Par ailleurs, il est essentiel de comprendre les implications éthiques de ces avancées technologiques.`;

// ── Bornes réalistes pour les 6 dimensions ───────────────────────

const FINGERPRINT_BOUNDS: Record<keyof StyleFingerprint, { min: number; max: number; label: string }> = {
  sentenceLength:    { min: 3,   max: 50,  label: 'Longueur de phrase (mots)' },
  vocabularyDensity: { min: 0.1, max: 1.0, label: 'Densité lexicale (TTR)' },
  connectorRate:     { min: 0,   max: 0.3, label: 'Taux de connecteurs' },
  repetitionRate:    { min: 0,   max: 1.0, label: 'Taux de répétition' },
  complexity:        { min: 3,   max: 10,  label: 'Complexité (caractères/mot)' },
  personalMarkers:   { min: 0,   max: 0.5, label: 'Marqueurs personnels' },
};

// ── Tests ────────────────────────────────────────────────────────

describe('QAF-2-B : Validation des empreintes stylistiques', () => {

  // ── 1. Déterminisme ─────────────────────────────────────────────

  describe('Stabilité — déterminisme', () => {
    it('même texte → même fingerprint (3 appels consécutifs)', () => {
      const results = [0, 1, 2].map(() => analyzeText(HUMAN_FR));
      const fp0 = results[0].styleFingerprint;
      for (let i = 1; i < 3; i++) {
        expect(results[i].styleFingerprint).toEqual(fp0);
      }
    });

    it('même texte → même score composite', () => {
      const s1 = analyzeText(HUMAN_FR).score;
      const s2 = analyzeText(HUMAN_FR).score;
      expect(s2).toBe(s1);
    });

    it('computeStyleDistance est déterministe', () => {
      const r1 = analyzeText(HUMAN_FR);
      const r2 = analyzeText(AI_FR);
      const fp1 = r1.styleFingerprint as StyleVector;
      const fp2 = r2.styleFingerprint as StyleVector;
      const d1 = computeStyleDistance(fp1, fp2);
      const d2 = computeStyleDistance(fp1, fp2);
      expect(d1.cosineSimilarity).toBe(d2.cosineSimilarity);
      expect(d1.euclideanDistance).toBe(d2.euclideanDistance);
      expect(d1.styleDistance).toBe(d2.styleDistance);
    });
  });

  // ── 2. Plages de dimensions ────────────────────────────────────

  describe('Plages de dimensions — bornes réalistes', () => {
    const testTexts = [
      { text: HUMAN_FR, label: 'FR humain' },
      { text: AI_FR, label: 'FR IA' },
      { text: AI_EN, label: 'EN IA' },
      { text: MULTI_PARA_TEXT, label: 'FR multi-para' },
    ];

    for (const { text, label } of testTexts) {
      describe(`Texte : ${label}`, () => {
        let fp: StyleFingerprint;

        it('extrait un fingerprint non vide', () => {
          const result = analyzeText(text);
          fp = result.styleFingerprint;
          const dims = Object.keys(fp) as (keyof StyleFingerprint)[];
          for (const dim of dims) {
            expect(typeof fp[dim]).toBe('number');
            expect(isNaN(fp[dim])).toBe(false);
          }
        });

        for (const [dim, bounds] of Object.entries(FINGERPRINT_BOUNDS)) {
          it(`${bounds.label} dans [${bounds.min}, ${bounds.max}]`, () => {
            if (!fp) fp = analyzeText(text).styleFingerprint;
            expect(fp[dim as keyof StyleFingerprint]).toBeGreaterThanOrEqual(bounds.min);
            expect(fp[dim as keyof StyleFingerprint]).toBeLessThanOrEqual(bounds.max);
          });
        }
      });
    }
  });

  // ── 3. Sensibilité ─────────────────────────────────────────────

  describe('Sensibilité — textes différents → distance significative', () => {
    it('texte humain FR vs texte IA FR : distance > 5', () => {
      const { distance } = compareTexts(HUMAN_FR, AI_FR);
      expect(distance.styleDistance).toBeGreaterThan(5);
    });

    it('texte humain FR vs texte IA EN : distance > 5', () => {
      const { distance } = compareTexts(HUMAN_FR, AI_EN);
      expect(distance.styleDistance).toBeGreaterThan(5);
    });

    it('même texte vs lui-même : distance = 0', () => {
      const { distance } = compareTexts(HUMAN_FR, HUMAN_FR);
      expect(distance.styleDistance).toBeCloseTo(0, 10);
      expect(distance.cosineSimilarity).toBeCloseTo(1, 5);
    });
  });

  // ── 4. Symétrie ────────────────────────────────────────────────

  describe('Symétrie — distance(A,B) = distance(B,A)', () => {
    it('cosineSimilarity et styleDistance sont symétriques', () => {
      const r1 = compareTexts(HUMAN_FR, AI_FR);
      const r2 = compareTexts(AI_FR, HUMAN_FR);
      expect(r1.distance.cosineSimilarity).toBeCloseTo(r2.distance.cosineSimilarity, 10);
      expect(r1.distance.euclideanDistance).toBeCloseTo(r2.distance.euclideanDistance, 10);
      expect(r1.distance.styleDistance).toBeCloseTo(r2.distance.styleDistance, 5);
    });
  });

  // ── 5. Invariance au format ────────────────────────────────────

  describe('Invariance au format', () => {
    it('espaces multiples → même score global', () => {
      const normal = analyzeText(HUMAN_FR);
      const extraSpaces = HUMAN_FR.replace(/  +/g, '   ');
      const spaced = analyzeText(extraSpaces);
      expect(spaced.score).toBe(normal.score);
    });

    it('retours à la ligne multiples → même score', () => {
      const normal = analyzeText(HUMAN_FR);
      const withBreaks = HUMAN_FR.replace(/\.\s/g, '.\n\n\n');
      const broken = analyzeText(withBreaks);
      expect(broken.score).toBe(normal.score);
    });
  });

  // ── 6. Cohérence intra-texte ───────────────────────────────────

  describe('Cohérence intra-texte — sections d\'un même texte', () => {
    it('Consistency Lab : ACI > 60 pour un texte d\'un seul auteur', () => {
      const report = analyzeConsistency(MULTI_PARA_TEXT, 'paragraph');
      expect(report.summary.authorConsistencyIndex).toBeGreaterThan(60);
    });

    it('Consistency Lab : sections "consistent" majoritaires', () => {
      const report = analyzeConsistency(MULTI_PARA_TEXT, 'paragraph');
      const consistentCount = report.summary.consistent;
      const totalSections = report.summary.totalSections;
      if (totalSections > 0) {
        expect(consistentCount).toBeGreaterThan(totalSections / 2);
      }
    });

    it('Consistency Lab : texte vide → 0 sections, ACI 100', () => {
      const report = analyzeConsistency('', 'paragraph');
      expect(report.sections.length).toBe(0);
      expect(report.summary.authorConsistencyIndex).toBe(100);
    });
  });

  // ── 7. Signature Drift ─────────────────────────────────────────

  describe('Signature Drift', () => {
    it('empreintes identiques → pas de drift', () => {
      const fp: FingerprintValues = {
        sentenceLength: 15, vocabularyDensity: 0.6, connectorRate: 0.08,
        repetitionRate: 0.1, complexity: 5.2, personalMarkers: 0.05,
      };
      const result = analyzeSignatureDrift(fp, fp);
      expect(result.hasDrift).toBe(false);
      expect(result.overallDriftScore).toBe(0);
      expect(result.explanations.length).toBe(0);
      expect(result.summary).toContain('stable');
    });

    it('grand écart → drift détecté sur au moins 1 dimension', () => {
      const fp1: FingerprintValues = {
        sentenceLength: 10, vocabularyDensity: 0.4, connectorRate: 0.05,
        repetitionRate: 0.15, complexity: 4.0, personalMarkers: 0.01,
      };
      const fp2: FingerprintValues = {
        sentenceLength: 30, vocabularyDensity: 0.8, connectorRate: 0.15,
        repetitionRate: 0.03, complexity: 7.5, personalMarkers: 0.20,
      };
      const result = analyzeSignatureDrift(fp1, fp2);
      expect(result.hasDrift).toBe(true);
      expect(result.overallDriftScore).toBeGreaterThan(0);
      expect(result.explanations.length).toBeGreaterThan(0);
    });

    it('drift < 5% → filtré (bruit)', () => {
      const fp1: FingerprintValues = {
        sentenceLength: 15, vocabularyDensity: 0.6, connectorRate: 0.08,
        repetitionRate: 0.1, complexity: 5.2, personalMarkers: 0.05,
      };
      const fp2: FingerprintValues = {
        sentenceLength: 15.5, vocabularyDensity: 0.615, connectorRate: 0.082,
        repetitionRate: 0.103, complexity: 5.3, personalMarkers: 0.051,
      };
      const result = analyzeSignatureDrift(fp1, fp2);
      expect(result.hasDrift).toBe(false);
    });
  });

  // ── 8. Goal Profiles ───────────────────────────────────────────

  describe('Goal Profiles', () => {
    it('5 profils disponibles', () => {
      const profiles = getGoalProfiles();
      expect(profiles.length).toBe(5);
      const ids = profiles.map(p => p.id);
      expect(ids).toContain('chercheur');
      expect(ids).toContain('journaliste');
      expect(ids).toContain('essayiste');
      expect(ids).toContain('vulgarisateur');
      expect(ids).toContain('propre-style');
    });

    it('compareToGoal retourne 6 dimensions', () => {
      const fp = analyzeText(MEDIUM_TEXT).styleFingerprint;
      const profile = getGoalProfiles()[0];
      const result = compareToGoal(fp, profile);
      expect(result.dimensions.length).toBe(6);
    });

    it('propre-style a des plages très larges → overallMatch élevé', () => {
      const fp = analyzeText(HUMAN_FR).styleFingerprint;
      const profile = getGoalProfiles().find(p => p.id === 'propre-style')!;
      const result = compareToGoal(fp, profile);
      // Les plages sont larges mais pas infinies, donc le match est élevé
      expect(result.overallMatch).toBeGreaterThan(60);
    });

    it('chaque dimension a un statut valide', () => {
      const fp = analyzeText(AI_FR).styleFingerprint;
      const profiles = getGoalProfiles();
      const validStatuses = ['within_range', 'above', 'below'];
      for (const profile of profiles) {
        const result = compareToGoal(fp, profile);
        for (const dim of result.dimensions) {
          expect(validStatuses).toContain(dim.status);
          expect(dim.match).toBeGreaterThanOrEqual(0);
          expect(dim.match).toBeLessThanOrEqual(100);
        }
      }
    });
  });

  // ── 9. vectorFromFingerprint ───────────────────────────────────

  describe('vectorFromFingerprint', () => {
    it('retourne un vecteur de 6 dimensions dans [0,1]', () => {
      const fp: StyleVector = {
        sentenceLength: 15, vocabularyDensity: 0.6, connectorRate: 0.08,
        repetitionRate: 0.1, complexity: 5.2, personalMarkers: 0.05,
      };
      const vec = vectorFromFingerprint(fp);
      expect(vec.length).toBe(6);
      for (const v of vec) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
    });
  });

  // ── 10. batchStyleDistances ────────────────────────────────────

  describe('batchStyleDistances', () => {
    it('calcule les distances par paires (triangle supérieur)', () => {
      const texts = [
        { text: HUMAN_FR, label: 'humain' },
        { text: AI_FR, label: 'IA' },
        { text: AI_EN, label: 'IA EN' },
      ];
      const results = batchStyleDistances(texts);
      expect(results.length).toBe(3);
      for (const r of results) {
        expect(r.i).toBeLessThan(r.j);
      }
    });

    it('1 seul texte → 0 paires', () => {
      const results = batchStyleDistances([{ text: HUMAN_FR, label: 'solo' }]);
      expect(results.length).toBe(0);
    });

    it('texte vide inclus → pas de crash', () => {
      const results = batchStyleDistances([
        { text: '', label: 'empty' },
        { text: HUMAN_FR, label: 'ok' },
      ]);
      expect(results.length).toBe(1);
    });
  });

  // ── 11. Writer Profile + Fingerprint ───────────────────────────

  describe('Writer Profile et Fingerprint', () => {
    it('buildProfile produit des métriques dans des plages valides', () => {
      const profile = buildProfile(MULTI_PARA_TEXT);
      expect(profile.metrics.avgSentenceLength).toBeGreaterThan(0);
      expect(profile.metrics.lexicalDiversity).toBeGreaterThanOrEqual(0);
      expect(profile.metrics.lexicalDiversity).toBeLessThanOrEqual(1);
      expect(profile.signaturePhrases.length).toBeLessThanOrEqual(6);
    });

    it('serializeProfile → parseProfile est réversible', () => {
      const profile = buildProfile(HUMAN_FR);
      const json = serializeProfile(profile);
      const parsed = parseProfile(json);
      expect(parsed.name).toBe(profile.name);
      expect(parsed.language).toBe(profile.language);
      expect(parsed.metrics).toEqual(profile.metrics);
      expect(parsed.signaturePhrases).toEqual(profile.signaturePhrases);
    });
  });
});